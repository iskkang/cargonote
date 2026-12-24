-- 配送ドライバー用の受領確認(POD)。
--  1) 共有リンクに「driver」を加える。倉庫用リンクとは別で、レポート発行後も使える
--  2) ドライバーには番号・貨物名・到着地だけを返す。倉庫の写真や取引先は返さない
--  3) 受け取る写真は、荷物・受領書・指摘箇所の3種類だけ
--  4) 作業種別「配送のみ」を追加
-- 追加だけなので既存の作業・写真には影響しない。何度流しても重複しない。

alter table share_links drop constraint if exists share_links_kind_check;
alter table share_links add constraint share_links_kind_check check (kind in ('worker','viewer','driver'));
alter table work_orders add column if not exists delivery_place text;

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
    'booking_no', o.booking_no, 'delivery_place', o.delivery_place, 'cargo_name', o.cargo_name, 'cargo_qty', o.cargo_qty, 'cargo_unit', o.cargo_unit,
    'containers', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'container_no', c.container_no,
        'cargo', (select count(*) from photos p where p.container_id = c.id and p.slot_key = 'pod_cargo' and p.status = 'uploaded'),
        'doc',   (select count(*) from photos p where p.container_id = c.id and p.slot_key = 'pod_doc'   and p.status = 'uploaded')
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
  if p_slot_key is null or p_slot_key not in ('pod_cargo','pod_doc','pod_ng') then raise exception 'invalid slot'; end if;
  -- 他の貨物の写真を指すパスは受け付けない。
  if coalesce(left(p_display_path, length(v_dir)) <> v_dir or left(p_thumb_path, length(v_dir)) <> v_dir, true) then raise exception 'invalid path'; end if;
  -- 電波が切れて送り直した同じ写真は、1枚として扱う。
  if exists (select 1 from photos where container_id = p_container_id and slot_key = p_slot_key and file_hash = p_file_hash) then return; end if;
  if (select count(*) from photos where container_id = p_container_id and slot_key like 'pod\_%') >= 60 then raise exception 'too many photos'; end if;
  insert into photos (container_id, slot_key, display_path, thumb_path, file_hash, byte_size, captured_at, status)
  values (p_container_id, p_slot_key, p_display_path, p_thumb_path, p_file_hash, p_byte_size, p_captured_at, 'uploaded');
end $$;

revoke all on function driver_bootstrap(text) from public;
revoke all on function driver_insert_photo(text, uuid, text, text, text, text, int, timestamptz) from public;
grant execute on function driver_bootstrap(text) to anon, authenticated;
grant execute on function driver_insert_photo(text, uuid, text, text, text, text, int, timestamptz) to anon, authenticated;

insert into work_type_templates (name, carrier, route, anchor_type, min_count, warning_text, rules, required_photos)
select '配送のみ', null, '配送のみ', 'control_no', 2, null, '{"flow":"delivery"}'::jsonb,
  '[
    {"key":"pod_cargo","label":"引き渡した荷物","instruction":"届け先に置いた状態で全体が見えるように","required":true},
    {"key":"pod_doc","label":"サイン済みの受領書","instruction":"書類全体とサインが読めるように","required":true}
  ]'::jsonb
where not exists (select 1 from work_type_templates where rules->>'flow' = 'delivery');
