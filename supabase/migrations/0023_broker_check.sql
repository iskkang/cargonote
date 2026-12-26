-- 乙仲(通関業者・海貨業者)の確認。現場の写真を乙仲が選び、送ったものだけが事務所に見える。
--  1) 作業に「確認用リンク」を付けると、そのあと届く現場の写真は「確認待ち」になる。配達の写真は対象外
--  2) 事務所には、送られた写真と、確認待ち・除外の枚数、除外の理由だけが見える。写真そのものは表からもファイルからも見えない
--  3) 確認用リンクは事務所が発行するため、最初に開いた人が暗証番号を決める。事務所の人がリンクだけで中を見ることはできない
--  4) 一度送った写真は取り消せない。除外した写真は、あとから送れる
-- リンクを付けていない作業は、これまでどおり。0022 のあとに実行する。何度流しても結果は同じ。
begin;

alter table share_links drop constraint if exists share_links_kind_check;
alter table share_links add constraint share_links_kind_check check (kind in ('worker','viewer','driver','checker'));
create unique index if not exists one_checker_per_job on share_links(work_order_id) where kind = 'checker';

create table if not exists photo_reviews (
  photo_id uuid primary key references photos(id) on delete cascade,
  work_order_id uuid not null references work_orders(id) on delete cascade,
  state text not null default 'pending' check (state in ('pending','sent','excluded')),
  reason text,
  decided_at timestamptz
);
create index if not exists idx_photo_reviews_job on photo_reviews(work_order_id);
create table if not exists check_access (
  link_id uuid primary key references share_links(id) on delete cascade,
  salt text not null default gen_random_uuid()::text,
  pin_hash text,
  access_key text unique,
  fails int not null default 0,
  locked_until timestamptz
);
create table if not exists discarded_hidden (name text primary key);
-- どの表も直接は読めない。下の関数だけが触る。
alter table photo_reviews enable row level security;
alter table check_access enable row level security;
alter table discarded_hidden enable row level security;
revoke all on table photo_reviews, check_access, discarded_hidden from public, anon, authenticated;

-- 確認用リンクは作り直せない。作り直せると、事務所が新しいリンクで中を見られてしまう。
create or replace function guard_checker_link() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    if old.kind = 'checker' and exists (select 1 from work_orders where id = old.work_order_id) then raise exception 'checker link is locked'; end if;
    return old;
  end if;
  if (old.kind = 'checker' or new.kind = 'checker') and to_jsonb(new) is distinct from to_jsonb(old) then raise exception 'checker link is locked'; end if;
  return new;
end $$;
-- 名前の順で最後に動かし、会社の印を付け直したあとの値で比べる。
drop trigger if exists zz_guard_checker_link on share_links;
create trigger zz_guard_checker_link before update or delete on share_links for each row execute function guard_checker_link();

create or replace function hold_photo() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(new.slot_key, '') not like 'pod\_%' then
    insert into photo_reviews (photo_id, work_order_id)
    select new.id, c.work_order_id from containers c join share_links l on l.work_order_id = c.work_order_id and l.kind = 'checker' where c.id = new.container_id;
  end if;
  return null;
end $$;
drop trigger if exists hold_photo on photos;
create trigger hold_photo after insert on photos for each row execute function hold_photo();

-- 事務所から見える範囲 --------------------------------------------------------
create or replace function photo_hidden(p_photo uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from photo_reviews where photo_id = p_photo and state <> 'sent')
$$;
drop policy if exists own_read on photos;
drop policy if exists own_sort on photos;
create policy own_read on photos for select to authenticated using (org_id = (select my_org()) and not photo_hidden(id));
create policy own_sort on photos for update to authenticated using (org_id = (select my_org()) and not photo_hidden(id)) with check (org_id = (select my_org()));

-- 確認用リンクがある作業では、送られた写真のファイルだけ。届く途中のファイルも見えない。
create or replace function captures_is_mine(p_name text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from containers c where c.id = captures_container(p_name) and c.org_id = my_org()
      and (not exists (select 1 from share_links l where l.work_order_id = c.work_order_id and l.kind = 'checker')
        or exists (select 1 from photos p where p.container_id = c.id and p_name in (p.display_path, p.thumb_path, p.original_path) and not photo_hidden(p.id))))
$$;
create or replace function captures_is_discarded(p_name text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from discarded_containers d where d.container_id = captures_container(p_name) and d.org_id = my_org())
    and not exists (select 1 from discarded_hidden h where h.name = p_name)
$$;
-- 作業を削除しても、送られなかった写真のファイルは事務所に見せない。
create or replace function keep_hidden() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into discarded_hidden (name)
    select distinct x.name from photos p, lateral (values (p.display_path), (p.thumb_path), (p.original_path)) x(name)
    where p.container_id = old.id and x.name is not null and photo_hidden(p.id) on conflict do nothing;
  return old;
end $$;
drop trigger if exists aa_keep_hidden on containers;
create trigger aa_keep_hidden before delete on containers for each row execute function keep_hidden();

create or replace function viewer_verify(p_token text) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('hash', p.file_hash, 'received_at', p.created_at)), '[]'::jsonb)
  from share_links l join containers c on c.work_order_id = l.work_order_id join photos p on p.container_id = c.id
  where l.token = p_token and l.kind = 'viewer' and l.revoked = false and (l.expires_at is null or l.expires_at > now()) and not photo_hidden(p.id)
$$;

-- 事務所に渡す枚数と理由。damage は「傷んだ箇所」として撮られた写真の枚数。
create or replace function check_summary() returns table (work_order_id uuid, opened boolean, pending int, sent int, excluded int, excluded_damage int, reasons jsonb)
language sql stable security definer set search_path = public as $$
  select l.work_order_id, exists (select 1 from check_access a where a.link_id = l.id and a.pin_hash is not null),
    (select count(*)::int from photo_reviews r where r.work_order_id = l.work_order_id and r.state = 'pending'),
    (select count(*)::int from photo_reviews r where r.work_order_id = l.work_order_id and r.state = 'sent'),
    (select count(*)::int from photo_reviews r where r.work_order_id = l.work_order_id and r.state = 'excluded'),
    (select count(*)::int from photo_reviews r join photos p on p.id = r.photo_id where r.work_order_id = l.work_order_id and r.state = 'excluded' and p.slot_key = 'damage'),
    (select coalesce(jsonb_agg(jsonb_build_object('reason', x.reason, 'n', x.n) order by x.n desc, x.reason), '[]'::jsonb)
      from (select r.reason, count(*)::int n from photo_reviews r where r.work_order_id = l.work_order_id and r.state = 'excluded' group by r.reason) x)
  from share_links l where l.kind = 'checker' and l.org_id = my_org()
$$;

-- 乙仲の画面 ----------------------------------------------------------------
create or replace function check_status(p_token text) returns text
language sql stable security definer set search_path = public as $$
  select case when a.pin_hash is null then 'new' else 'set' end
  from share_links l left join check_access a on a.link_id = l.id where l.token = p_token and l.kind = 'checker'
$$;

-- 最初の人は暗証番号を決め、次からは同じ番号で開く。合えば、この端末用の鍵を返す。
create or replace function check_open(p_token text, p_pin text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_link share_links; a check_access; v_hash text;
begin
  select * into v_link from share_links where token = p_token and kind = 'checker';
  if not found then return jsonb_build_object('state', 'invalid'); end if;
  if coalesce(p_pin, '') !~ '^[0-9]{4,12}$' then return jsonb_build_object('state', 'format'); end if;
  insert into check_access (link_id) values (v_link.id) on conflict do nothing;
  select * into a from check_access where link_id = v_link.id for update;
  if a.locked_until > now() then return jsonb_build_object('state', 'locked'); end if;
  v_hash := encode(sha256(convert_to(a.salt || p_pin, 'UTF8')), 'hex');
  if a.pin_hash is null then
    a.access_key := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
    update check_access set pin_hash = v_hash, access_key = a.access_key where link_id = v_link.id;
    insert into audit_logs (entity_type, entity_id, work_order_id, action, actor, detail, org_id)
    values ('check', v_link.id, v_link.work_order_id, 'open', 'checker', '{}'::jsonb, v_link.org_id);
  elsif a.pin_hash <> v_hash then
    update check_access set fails = case when fails >= 4 then 0 else fails + 1 end, locked_until = case when fails >= 4 then now() + interval '15 minutes' end where link_id = v_link.id;
    return jsonb_build_object('state', case when a.fails >= 4 then 'locked' else 'wrong' end);
  else
    update check_access set fails = 0, locked_until = null where link_id = v_link.id;
  end if;
  return jsonb_build_object('state', 'ok', 'key', a.access_key);
end $$;

create or replace function check_job(p_key text) returns uuid
language sql stable security definer set search_path = public as $$
  select l.work_order_id from check_access a join share_links l on l.id = a.link_id where a.access_key = p_key
$$;

create or replace function check_list(p_key text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('booking_no', o.booking_no, 'cargo_name', o.cargo_name, 'cargo_qty', o.cargo_qty, 'cargo_unit', o.cargo_unit,
    'nos', (select coalesce(jsonb_agg(c.container_no order by c.created_at, c.container_no), '[]'::jsonb) from containers c where c.work_order_id = o.id),
    'worker_token', (select l.token from share_links l where l.work_order_id = o.id and l.kind = 'worker' and l.revoked = false and (l.expires_at is null or l.expires_at > now()) limit 1),
    'photos', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'slot_key', p.slot_key, 'thumb', p.thumb_path, 'display', p.display_path, 'captured_at', p.captured_at,
        'received_at', p.created_at, 'state', r.state, 'reason', r.reason, 'decided_at', r.decided_at) order by p.created_at, p.id), '[]'::jsonb)
      from photo_reviews r join photos p on p.id = r.photo_id where r.work_order_id = o.id))
  from work_orders o where o.id = check_job(p_key)
$$;

-- p_send: 送る写真 / p_exclude: 送らない写真と理由 [{"id":"…","reason":"…"}]
create or replace function check_decide(p_key text, p_send uuid[], p_exclude jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_wo uuid := check_job(p_key); v_sent int; v_out int;
begin
  if v_wo is null then raise exception 'invalid key'; end if;
  if exists (select 1 from jsonb_array_elements(coalesce(p_exclude, '[]'::jsonb)) x where char_length(btrim(coalesce(x->>'reason', ''))) not between 1 and 100) then raise exception 'reason is required'; end if;
  update photo_reviews set state = 'sent', reason = null, decided_at = now()
    where work_order_id = v_wo and photo_id = any(coalesce(p_send, '{}')) and state <> 'sent';
  get diagnostics v_sent = row_count;
  update photo_reviews r set state = 'excluded', reason = btrim(x->>'reason'), decided_at = now()
    from jsonb_array_elements(coalesce(p_exclude, '[]'::jsonb)) x
    where r.work_order_id = v_wo and r.photo_id = (x->>'id')::uuid and r.state = 'pending';
  get diagnostics v_out = row_count;
  if v_sent + v_out > 0 then
    insert into audit_logs (entity_type, entity_id, work_order_id, action, actor, detail, org_id)
    select 'check', v_wo, v_wo, 'send', 'checker', jsonb_build_object('sent', v_sent, 'excluded', v_out), o.org_id from work_orders o where o.id = v_wo;
  end if;
  return jsonb_build_object('sent', v_sent, 'excluded', v_out);
end $$;

-- 写真ファイル。鍵はヘッダーで届く。確認の対象になった写真だけを読める。
create or replace function captures_for_checker(p_name text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from photo_reviews r join photos p on p.id = r.photo_id
    where p.container_id = captures_container(p_name) and p_name in (p.display_path, p.thumb_path)
      and r.work_order_id = check_job(nullif(current_setting('request.headers', true), '')::json->>'x-check-key'))
$$;
drop policy if exists "captures read by checker" on storage.objects;
create policy "captures read by checker" on storage.objects for select to anon using (bucket_id = 'captures' and public.captures_for_checker(name));

-- SQL Editor 専用。暗証番号を忘れたとき:  select reset_check_pin('確認用リンクの /k/ のあとの文字');
create or replace function reset_check_pin(p_token text) returns text
language plpgsql security definer set search_path = public as $$
declare v_link share_links;
begin
  select * into v_link from share_links where token = p_token and kind = 'checker';
  if not found then raise exception 'リンクが見つかりません'; end if;
  delete from check_access where link_id = v_link.id;
  insert into audit_logs (entity_type, entity_id, work_order_id, action, actor, detail, org_id) values ('check', v_link.id, v_link.work_order_id, 'reset', 'system', '{}'::jsonb, v_link.org_id);
  return 'ok';
end $$;

revoke all on function guard_checker_link(), hold_photo(), keep_hidden(), check_job(text), reset_check_pin(text) from public, anon, authenticated;
revoke all on function photo_hidden(uuid), check_summary() from public, anon;
grant execute on function photo_hidden(uuid), check_summary() to authenticated;
revoke all on function captures_for_checker(text), check_status(text), check_open(text, text), check_list(text), check_decide(text, uuid[], jsonb) from public;
grant execute on function captures_for_checker(text) to anon;
grant execute on function check_status(text), check_open(text, text), check_list(text), check_decide(text, uuid[], jsonb) to anon, authenticated;

commit;

select 'ok' as result, (select count(*) from pg_trigger where tgname in ('zz_guard_checker_link','hold_photo','aa_keep_hidden')) as triggers, (select count(*) from photo_reviews) as held;
