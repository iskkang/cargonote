-- 受け取った写真を、あとから変えられないようにする。0019 のあとに流す。
--  1) 写真は、分類(撮影箇所)以外を変えられない。1枚だけ消すこともできない。受信日時はサーバーが付ける
--  2) 作業・貨物・写真・リンク・レポートの変更は、DB が自動で記録する。記録は変更も削除もできない
--  3) 写真ファイルは上書きできない。消せるのは、作業ごと削除したあとだけ
--  4) 受け取った方が、いま見ている写真と受信時の記録を照らし合わせられる
-- 何度流しても結果は同じ。途中で失敗したときは何も変わらない。
begin;

-- 1) 写真 -----------------------------------------------------------------
create or replace function guard_photo() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.created_at := now();
    return new;
  elsif tg_op = 'UPDATE' then
    if to_jsonb(new) - 'slot_key' is distinct from to_jsonb(old) - 'slot_key' then raise exception 'photo is locked'; end if;
    return new;
  end if;
  -- 作業ごと削除したときは、貨物が先に消えているので通る。
  if exists (select 1 from containers where id = old.container_id) then raise exception 'photo is locked'; end if;
  return old;
end $$;
drop trigger if exists guard_photo on photos;
create trigger guard_photo before insert or update or delete on photos for each row execute function guard_photo();

-- 貨物だけを消したり別の作業へ移したりすると写真も動くので、作業の削除だけを認める。
create table if not exists discarded_containers (
  container_id uuid primary key,
  org_id uuid not null references organizations(id),
  discarded_at timestamptz not null default now()
);
alter table discarded_containers enable row level security;

create or replace function guard_container() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    if new.id <> old.id or new.work_order_id <> old.work_order_id then raise exception 'container is locked'; end if;
    return new;
  end if;
  if exists (select 1 from work_orders where id = old.work_order_id) then raise exception 'container is locked'; end if;
  insert into discarded_containers (container_id, org_id) values (old.id, old.org_id) on conflict do nothing;
  return old;
end $$;
drop trigger if exists guard_container on containers;
create trigger guard_container before update or delete on containers for each row execute function guard_container();

-- 2) 変更の記録 -------------------------------------------------------------
alter table audit_logs add column if not exists work_order_id uuid;
create index if not exists idx_audit_logs_work_order on audit_logs(work_order_id);

create or replace function write_log() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_new jsonb := to_jsonb(new);
  v_old jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) end;
  v_wo uuid; v_detail jsonb; v_action text;
begin
  v_wo := case tg_table_name
    when 'work_orders' then (v_new->>'id')::uuid
    when 'photos' then (select work_order_id from containers where id = (v_new->>'container_id')::uuid)
    else (v_new->>'work_order_id')::uuid end;

  if tg_op = 'UPDATE' then
    select jsonb_object_agg(n.key, jsonb_build_array(v_old->n.key, n.value)) into v_detail
      from jsonb_each(v_new) n where n.value is distinct from v_old->n.key and n.key not in ('token', 'password_hash');
    if v_detail is null then return null; end if;
    v_action := 'update';
  else
    v_action := 'create';
    v_detail := case tg_table_name
      when 'photos' then jsonb_build_object('slot_key', v_new->'slot_key', 'captured_at', v_new->'captured_at')
      when 'share_links' then jsonb_build_object('kind', v_new->'kind')
      when 'containers' then jsonb_build_object('container_no', v_new->'container_no')
      when 'work_orders' then jsonb_build_object('booking_no', v_new->'booking_no')
      else '{}'::jsonb end;
  end if;
  if tg_table_name = 'photos' then v_detail := v_detail || jsonb_build_object('hash', v_new->'file_hash'); end if;

  insert into audit_logs (entity_type, entity_id, work_order_id, action, actor, detail, org_id)
  values (tg_table_name, (v_new->>'id')::uuid, v_wo, v_action,
    -- ログインした人はメールアドレス、リンクから操作した現場は「link」、管理画面で直接行った変更は「system」
    coalesce((select email from auth.users where id = auth.uid()),
             case when nullif(current_setting('request.jwt.claims', true), '') is not null then 'link' else 'system' end),
    v_detail, (v_new->>'org_id')::uuid);
  return null;
end $$;

do $$
declare r record;
begin
  for r in select * from (values
    ('work_orders', 'after insert or update'), ('containers', 'after insert or update'), ('photos', 'after insert or update'),
    ('share_links', 'after insert or update'), ('publications', 'after insert')) v(t, ev)
  loop
    execute format('drop trigger if exists write_log on %I', r.t);
    execute format('create trigger write_log %s on %I for each row execute function write_log()', r.ev, r.t);
  end loop;
end $$;
-- 削除は、貨物と写真がまだ残っているうちに中身ごと記録する。
create or replace function write_delete_log() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into audit_logs (entity_type, entity_id, work_order_id, action, actor, detail, org_id)
  select 'work_orders', old.id, old.id, 'delete',
    coalesce((select email from auth.users where id = auth.uid()),
             case when nullif(current_setting('request.jwt.claims', true), '') is not null then 'link' else 'system' end),
    jsonb_build_object('booking_no', old.booking_no, 'customer', (select name from customers where id = old.customer_id),
      'containers', (select coalesce(jsonb_agg(c.container_no order by c.created_at), '[]') from containers c where c.work_order_id = old.id),
      'photos', (select coalesce(jsonb_agg(jsonb_build_object('hash', p.file_hash, 'received_at', p.created_at) order by p.created_at), '[]')
                 from photos p join containers c on c.id = p.container_id where c.work_order_id = old.id)),
    old.org_id;
  return old;
end $$;
drop trigger if exists write_delete_log on work_orders;
create trigger write_delete_log before delete on work_orders for each row execute function write_delete_log();

create or replace function lock_log() returns trigger language plpgsql set search_path = public as $$
begin raise exception 'log is locked'; end $$;
drop trigger if exists lock_log on audit_logs;
drop trigger if exists lock_log_all on audit_logs;
create trigger lock_log before update or delete on audit_logs for each row execute function lock_log();
create trigger lock_log_all before truncate on audit_logs for each statement execute function lock_log();

revoke all on function guard_photo(), guard_container(), write_log(), write_delete_log(), lock_log() from public, anon, authenticated;

-- 画面から直接できること。写真はリンクからだけ届き、記録は読むだけ、発行したレポートは変えられない。
drop policy if exists own_company on photos;
drop policy if exists own_read on photos;
drop policy if exists own_sort on photos;
create policy own_read on photos for select to authenticated using (org_id = (select my_org()));
create policy own_sort on photos for update to authenticated using (org_id = (select my_org())) with check (org_id = (select my_org()));
drop policy if exists own_company on audit_logs;
drop policy if exists own_read on audit_logs;
create policy own_read on audit_logs for select to authenticated using (org_id = (select my_org()));
drop policy if exists own_company on publications;
drop policy if exists own_read on publications;
drop policy if exists own_issue on publications;
create policy own_read on publications for select to authenticated using (org_id = (select my_org()));
create policy own_issue on publications for insert to authenticated with check (org_id = (select my_org()));

-- 3) 写真ファイル -----------------------------------------------------------
create or replace function captures_is_discarded(p_name text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from discarded_containers d where d.container_id = captures_container(p_name) and d.org_id = my_org())
$$;
revoke all on function captures_is_discarded(text) from public, anon;
grant execute on function captures_is_discarded(text) to authenticated;
drop policy if exists "captures read own company" on storage.objects;
drop policy if exists "captures delete own company" on storage.objects;
create policy "captures read own company" on storage.objects for select to authenticated
  using (bucket_id = 'captures' and (public.captures_is_mine(name) or public.captures_is_discarded(name)));
create policy "captures delete own company" on storage.objects for delete to authenticated
  using (bucket_id = 'captures' and public.captures_is_discarded(name));

-- 4) 照合 -----------------------------------------------------------------
-- 有効なレポートのリンクに対して、受信したときの値(ハッシュ)と受信日時だけを返す。
create or replace function viewer_verify(p_token text) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('hash', p.file_hash, 'received_at', p.created_at)), '[]'::jsonb)
  from share_links l join containers c on c.work_order_id = l.work_order_id join photos p on p.container_id = c.id
  where l.token = p_token and l.kind = 'viewer' and l.revoked = false and (l.expires_at is null or l.expires_at > now())
$$;
revoke all on function viewer_verify(text) from public;
grant execute on function viewer_verify(text) to anon, authenticated;

commit;

select 'ok' as tamper_proof, (select count(*) from pg_trigger where tgname in ('guard_photo','guard_container','write_log','write_delete_log','lock_log','lock_log_all')) as triggers;
