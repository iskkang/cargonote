-- 届いた受領書(POD)と CMR を、事務所の人が目で見て確認した記録。0020 のあとに流す。
--  1) 確認した写真、日時、確認した人を残す。写真そのものには触らない
--  2) 確認は自分の会社の書類だけ。画面から直接この表は書き換えられない
--  3) 写真の分類を変えたら(撮り直しなど)、その確認は取り消す
-- 追加だけなので既存の作業・写真には影響しない。何度流しても同じ結果になる。
begin;

create table if not exists doc_checks (
  photo_id uuid primary key references photos(id) on delete cascade,
  org_id uuid not null references organizations(id),
  checked_by text,
  checked_at timestamptz not null default now()
);
create index if not exists idx_doc_checks_org on doc_checks(org_id);
alter table doc_checks enable row level security;
drop policy if exists own_read on doc_checks;
create policy own_read on doc_checks for select to authenticated using (org_id = (select my_org()));
revoke all on doc_checks from public, anon, authenticated;
grant select on doc_checks to authenticated;

create or replace function confirm_document(p_photo uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v record; v_who text;
begin
  select p.id, p.org_id, p.slot_key, p.file_hash, c.work_order_id into v
    from photos p join containers c on c.id = p.container_id
    where p.id = p_photo and p.org_id = my_org();
  if v.id is null then raise exception 'photo not found'; end if;
  if v.slot_key is null or v.slot_key not in ('pod_doc', 'pod_cmr') then raise exception 'not a document'; end if;
  select email into v_who from auth.users where id = auth.uid();
  insert into doc_checks (photo_id, org_id, checked_by) values (v.id, v.org_id, v_who) on conflict do nothing;
  if not found then return; end if;
  insert into audit_logs (entity_type, entity_id, work_order_id, action, actor, detail, org_id)
  values ('doc_checks', v.id, v.work_order_id, 'confirm', v_who, jsonb_build_object('slot_key', v.slot_key, 'hash', v.file_hash), v.org_id);
end $$;

create or replace function drop_doc_check() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.slot_key is distinct from old.slot_key then delete from doc_checks where photo_id = new.id; end if;
  return null;
end $$;
drop trigger if exists drop_doc_check on photos;
create trigger drop_doc_check after update on photos for each row execute function drop_doc_check();

revoke all on function drop_doc_check() from public, anon, authenticated;
revoke all on function confirm_document(uuid) from public, anon;
grant execute on function confirm_document(uuid) to authenticated;

commit;

select 'ok' as result, to_regclass('public.doc_checks') is not null as ready, (select count(*) from doc_checks) as confirmed;
