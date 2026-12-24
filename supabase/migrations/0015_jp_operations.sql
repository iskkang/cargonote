-- 日本の実務に合わせた項目を追加する。
--  1) 作業に Booking No.・本船・CY CUT を持たせる(CUT の近い順に並べるため)
--  2) 作業者(荷主・倉庫)がコンテナ番号とシール番号を画面から知らせる
--  3) 倉庫作業(入荷・保管・出荷)の作業種別
-- 列の追加だけなので、既存の作業・写真には影響しない。2回流しても重複しない。

alter table work_orders
  add column if not exists booking_no text,
  add column if not exists vessel text,
  add column if not exists cut_date date;

create or replace function worker_update_container(
  p_token text, p_container_id uuid, p_container_no text, p_seal_no text
) returns void language plpgsql security definer set search_path = public as $$
declare v_wo uuid; v_no text := upper(regexp_replace(coalesce(p_container_no, ''), '\s', '', 'g'));
begin
  select work_order_id into v_wo from share_links
    where token = p_token and kind = 'worker' and revoked = false
      and (expires_at is null or expires_at > now())
    limit 1;
  if v_wo is null then raise exception 'invalid token'; end if;
  if not exists (select 1 from containers where id = p_container_id and work_order_id = v_wo) then
    raise exception 'container not in work order';
  end if;
  -- 発行済みの内容は後から書き換えさせない。
  if exists (select 1 from work_orders where id = v_wo and status = 'published') then
    raise exception 'already published';
  end if;
  if length(v_no) > 40 or length(coalesce(p_seal_no, '')) > 40 then raise exception 'value too long'; end if;
  update containers set
    container_no = case when v_no = '' then container_no else v_no end,
    seal_no = nullif(btrim(coalesce(p_seal_no, '')), '')
  where id = p_container_id;
end $$;

revoke all on function worker_update_container(text, uuid, text, text) from public;
grant execute on function worker_update_container(text, uuid, text, text) to anon, authenticated;

insert into work_type_templates (name, carrier, route, anchor_type, min_count, warning_text, rules, required_photos)
select '倉庫作業 — 入荷・保管・出荷', null, '倉庫', 'control_no', 6,
  'ケースマークまたは管理番号が写るように撮影してください。', '{}'::jsonb,
  '[
    {"key":"wh_arrival","label":"入荷時の外装","instruction":"四面のうち二面以上が見えるように","required":true},
    {"key":"wh_quantity","label":"荷姿・個数","instruction":"全体の個数が数えられるように","required":true},
    {"key":"wh_label","label":"ケースマーク","instruction":"文字が読み取れるように接写","required":true},
    {"key":"wh_stored","label":"保管状態","instruction":"置き場と積み重ねが分かるように","required":true},
    {"key":"wh_out","label":"出荷時の荷姿","instruction":"ラップ・バンド掛けが分かるように","required":true},
    {"key":"wh_loaded","label":"トラック積込後","instruction":"荷台全体と固縛が見えるように","required":true}
  ]'::jsonb
where not exists (select 1 from work_type_templates where route = '倉庫');
