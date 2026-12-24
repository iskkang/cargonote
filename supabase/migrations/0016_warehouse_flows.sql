-- 倉庫を通る貨物の流れ(輸出・輸入・保管)を工程として扱う。
--  1) 作業に品名・個数、貨物ごとに検品結果(checks)を持たせる
--  2) 現場が検品結果を画面から保存する関数
--  3) 流れごとの作業種別を5件追加し、0015 の倉庫作業を「保管のみ」にする
-- 追加だけなので既存の作業・写真には影響しない。何度流しても重複しない。

alter table work_orders
  add column if not exists cargo_name text,
  add column if not exists cargo_qty int,
  add column if not exists cargo_unit text;
alter table containers add column if not exists checks jsonb not null default '{}'::jsonb;

create or replace function worker_save_checks(p_token text, p_container_id uuid, p_checks jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare v_wo uuid;
begin
  select work_order_id into v_wo from share_links
    where token = p_token and kind = 'worker' and revoked = false
      and (expires_at is null or expires_at > now())
    limit 1;
  if v_wo is null then raise exception 'invalid token'; end if;
  if not exists (select 1 from containers where id = p_container_id and work_order_id = v_wo) then
    raise exception 'container not in work order';
  end if;
  if exists (select 1 from work_orders where id = v_wo and status = 'published') then
    raise exception 'already published';
  end if;
  if p_checks is null or jsonb_typeof(p_checks) <> 'object' or length(p_checks::text) > 8000 then
    raise exception 'invalid checks';
  end if;
  update containers set checks = checks || p_checks where id = p_container_id;
end $$;

revoke all on function worker_save_checks(text, uuid, jsonb) from public;
grant execute on function worker_save_checks(text, uuid, jsonb) to anon, authenticated;

update work_type_templates set name = '保管のみ', rules = rules || '{"flow":"storage"}'::jsonb where route = '倉庫';

with s(k, j) as (values
  ('devan', '[
    {"key":"dv_closed","label":"到着時の扉","instruction":"番号と両扉が見えるように","required":true},
    {"key":"dv_seal","label":"到着時のシール","instruction":"切る前に番号が読めるように","required":true},
    {"key":"dv_open","label":"開扉直後","instruction":"荷物に触る前の状態","required":true},
    {"key":"dv_empty","label":"取り出し後の庫内","instruction":"残荷がなく、床と壁が見えるように","required":true}]'::jsonb),
  ('arrival', '[
    {"key":"wh_arrival","label":"貨物の外装","instruction":"二面以上が見えるように","required":true},
    {"key":"wh_quantity","label":"荷姿・個数","instruction":"全体の個数が数えられるように","required":true},
    {"key":"wh_label","label":"ラベル・ケースマーク","instruction":"文字が読み取れるように接写","required":true}]'::jsonb),
  ('storage', '[{"key":"wh_stored","label":"保管状態","instruction":"置き場と積み重ねが分かるように","required":true}]'::jsonb),
  ('truck', '[
    {"key":"wh_out","label":"出荷時の荷姿","instruction":"ラップ・バンド掛けが分かるように","required":true},
    {"key":"wh_loaded","label":"トラック積込後","instruction":"荷台全体と固縛が見えるように","required":true}]'::jsonb),
  ('van', '[
    {"key":"empty","label":"空コンテナ","instruction":"番号が見えるように","required":true},
    {"key":"half","label":"半積み","instruction":"番号が見えるように","required":true},
    {"key":"full","label":"満載","instruction":"番号が見えるように","required":true},
    {"key":"shoring","label":"ショアリング・固縛後","instruction":"角材・ラッシングが分かるように","required":true},
    {"key":"one_door","label":"片扉閉鎖","instruction":"番号全体が見えるように","required":true},
    {"key":"sealed","label":"封印完了(両扉)","instruction":"両扉とシールの位置が分かるように","required":true},
    {"key":"seal","label":"シール接写","instruction":"シール番号が読み取れるように","required":true},
    {"key":"csc","label":"CSC プレート","instruction":"プレートの文字が読めるように","required":true}]'::jsonb)
), f(flow, name, anchor, stages) as (values
  ('export_air', '輸出・航空',      'control_no',   array['arrival','storage','truck']),
  ('export_fcl', '輸出・海上 FCL',  'container_no', array['arrival','storage','van']),
  ('export_lcl', '輸出・海上 LCL',  'control_no',   array['arrival','storage','truck']),
  ('import_fcl', '輸入・海上 FCL',  'container_no', array['devan','arrival','storage','truck']),
  ('import_lcl', '輸入・LCL、航空', 'control_no',   array['arrival','storage','truck'])
), built as (
  select f.flow, f.name, f.anchor, jsonb_agg(e.v order by st.n, e.n) as photos
  from f
  cross join lateral unnest(f.stages) with ordinality st(k, n)
  join s on s.k = st.k
  cross join lateral jsonb_array_elements(s.j) with ordinality e(v, n)
  group by f.flow, f.name, f.anchor
)
insert into work_type_templates (name, carrier, route, anchor_type, min_count, warning_text, rules, required_photos)
select name, null, name, anchor, jsonb_array_length(photos), null, jsonb_build_object('flow', flow), photos
from built b
where not exists (select 1 from work_type_templates t where t.rules->>'flow' = b.flow);
