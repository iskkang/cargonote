-- 日本発の一般輸出バンニング用テンプレートを追加する。
--
-- 既存の2件(TSR / TCR)はロシア鉄道・中国税関向けの注意文を持つため、
-- 日本の荷主や倉庫に渡す作業には合わない。注意文を一般的なものにした
-- テンプレートを別に用意する。撮影項目の key は既存と同じにして、
-- 検品画面・レポートがそのまま使えるようにする。
-- 2回流しても重複しないよう、同じ route が無いときだけ追加する。

insert into work_type_templates (name, carrier, route, anchor_type, min_count, warning_text, rules, required_photos)
select
  'コンテナ・バンニング — 輸出 (一般)', null, '輸出', 'container_no', 8,
  'すべての写真にコンテナ番号が写るように撮影してください。',
  '{"container_no_visible":true,"csc_exempt":true}'::jsonb,
  '[
    {"key":"empty","label":"空コンテナ","instruction":"番号が見えるように","required":true},
    {"key":"half","label":"半積み","instruction":"番号が見えるように","required":true},
    {"key":"full","label":"満載","instruction":"番号が見えるように","required":true},
    {"key":"shoring","label":"ショアリング・固縛後","instruction":"番号が見えるように、しっかり固定","required":true},
    {"key":"one_door","label":"片扉閉鎖","instruction":"番号全体が見えるように","required":true},
    {"key":"sealed","label":"封印完了(両扉)","instruction":"シール封印","required":true},
    {"key":"seal","label":"シール接写","instruction":"シール番号が読み取れるように","required":true},
    {"key":"csc","label":"CSC プレート","instruction":"番号規則の例外","required":true}
  ]'::jsonb
where not exists (select 1 from work_type_templates where route = '輸出');
