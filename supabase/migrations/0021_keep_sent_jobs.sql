-- お客様へ送ったレポートの作業を、あとから消せないようにする。0020 のあとに流す。
--  1) レポートを一度でも発行した作業(途中で見せたものを含む)は削除できない。発行を取り消しても同じ
--  2) 発行したレポートの控えは、変更も削除もできない
-- 送っていない作業は、これまでどおり削除でき、記録が残る。何度流しても結果は同じ。
begin;

create or replace function guard_sent_job() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from publications where work_order_id = old.id) then raise exception 'sent job is locked'; end if;
  return old;
end $$;
drop trigger if exists guard_sent_job on work_orders;
create trigger guard_sent_job before delete on work_orders for each row execute function guard_sent_job();

create or replace function lock_report() returns trigger language plpgsql set search_path = public as $$
begin raise exception 'report is locked'; end $$;
drop trigger if exists lock_report on publications;
drop trigger if exists lock_report_all on publications;
create trigger lock_report before update or delete on publications for each row execute function lock_report();
create trigger lock_report_all before truncate on publications for each statement execute function lock_report();

revoke all on function guard_sent_job(), lock_report() from public, anon, authenticated;

commit;

select 'ok' as keep_sent_jobs, (select count(*) from pg_trigger where tgname in ('guard_sent_job','lock_report','lock_report_all')) as triggers;
