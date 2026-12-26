-- 配達書類の管理。CMR(国際道路貨物運送状)を受領書(POD)と分けて受け取り、書類の期限を持たせる。
--  1) 作業ごとに「CMR も必要か」「書類をいつまでに回収するか」を記録する
--  2) ドライバーのリンクから、サイン済みの CMR も送れるようにする
-- 追加だけなので既存の作業・写真には影響しない。何度流しても同じ結果になる。
begin;

alter table work_orders add column if not exists need_cmr boolean not null default false;
alter table work_orders add column if not exists docs_due date;

create or replace function driver_bootstrap(p_token text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_wo uuid; v_out jsonb;
begin
  select work_order_id into v_wo from share_links
    where token = p_token and kind = 'driver' and revoked = false
      and (expires_at is null or expires_at > now())
    limit 1;
  if v_wo is null then return null; end if;
  select jsonb_build_object(
    'booking_no', o.booking_no, 'delivery_place', o.delivery_place, 'cargo_name', o.cargo_name, 'cargo_qty', o.cargo_qty, 'cargo_unit', o.cargo_unit, 'need_cmr', o.need_cmr,
    'containers', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'container_no', c.container_no,
        'cargo', (select count(*) from photos p where p.container_id = c.id and p.slot_key = 'pod_cargo' and p.status = 'uploaded'),
        'doc',   (select count(*) from photos p where p.container_id = c.id and p.slot_key = 'pod_doc'   and p.status = 'uploaded'),
        'cmr',   (select count(*) from photos p where p.container_id = c.id and p.slot_key = 'pod_cmr'   and p.status = 'uploaded')
      ) order by c.created_at, c.container_no) from containers c where c.work_order_id = o.id), '[]'::jsonb))
    into v_out from work_orders o where o.id = v_wo;
  return v_out;
end $$;

create or replace function driver_insert_photo(
  p_token text, p_container_id uuid, p_slot_key text,
  p_display_path text, p_thumb_path text, p_file_hash text, p_byte_size int, p_captured_at timestamptz
) returns void language plpgsql security definer set search_path = public as $$
declare v_wo uuid; v_dir text := 'containers/' || p_container_id::text || '/pod_';
begin
  select work_order_id into v_wo from share_links
    where token = p_token and kind = 'driver' and revoked = false
      and (expires_at is null or expires_at > now())
    limit 1;
  if v_wo is null then raise exception 'invalid token'; end if;
  if not exists (select 1 from containers where id = p_container_id and work_order_id = v_wo) then
    raise exception 'container not in work order';
  end if;
  if p_slot_key is null or p_slot_key not in ('pod_cargo','pod_doc','pod_cmr','pod_ng') then raise exception 'invalid slot'; end if;
  -- 他の貨物の写真を指すパスは受け付けない。
  if coalesce(left(p_display_path, length(v_dir)) <> v_dir or left(p_thumb_path, length(v_dir)) <> v_dir, true) then raise exception 'invalid path'; end if;
  -- 電波が切れて送り直した同じ写真は、1枚として扱う。
  if exists (select 1 from photos where container_id = p_container_id and slot_key = p_slot_key and file_hash = p_file_hash) then return; end if;
  if (select count(*) from photos where container_id = p_container_id and slot_key like 'pod\_%') >= 60 then raise exception 'too many photos'; end if;
  insert into photos (container_id, slot_key, display_path, thumb_path, file_hash, byte_size, captured_at, status)
  values (p_container_id, p_slot_key, p_display_path, p_thumb_path, p_file_hash, p_byte_size, p_captured_at, 'uploaded');
end $$;

commit;

select 'ok' as result, count(*) as columns from information_schema.columns
 where table_schema = 'public' and table_name = 'work_orders' and column_name in ('need_cmr', 'docs_due');
