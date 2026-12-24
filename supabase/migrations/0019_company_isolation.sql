-- 会社ごとにデータを分ける。ログインした人には、自分の会社の作業・取引先・写真だけが見える。
--  1) 会社(organizations)と所属(memberships)。1つのアカウントは1つの会社に所属する
--  2) 作業・取引先・写真などに会社の印(org_id)を付ける。印は DB が親の行から自動で付け、画面からは変えられない
--  3) 表と写真ファイルの閲覧・変更を、自分の会社の分だけに限る。以前の「ログインすれば全部見える」規則はすべて外す
--  4) 写真ファイルは、有効な撮影リンクがある貨物の場所にだけ送れる
-- 既存のデータと既存のアカウントは、すべて「MTL Japan」に入れる。何度流しても結果は同じ。
-- 途中で失敗したときは何も変わらない(全体で1つの取引)。
begin;

-- 1) 会社と所属 ------------------------------------------------------------
create table if not exists organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);
create table if not exists memberships (
  user_id uuid primary key references auth.users(id) on delete cascade,
  org_id uuid not null references organizations(id),
  created_at timestamptz not null default now()
);
create index if not exists idx_memberships_org on memberships(org_id);

create or replace function my_org() returns uuid
language sql stable security definer set search_path = public as $$
  select org_id from memberships where user_id = auth.uid()
$$;
revoke all on function my_org() from public, anon;
grant execute on function my_org() to authenticated;

-- 最初の1回だけ、いまのアカウントを全員 MTL Japan に入れる。
do $$
declare v_org uuid;
begin
  if not exists (select 1 from organizations) then
    insert into organizations (name) values ('MTL Japan') returning id into v_org;
    insert into memberships (user_id, org_id) select id, v_org from auth.users;
  end if;
end $$;

-- 2) 会社の印 --------------------------------------------------------------
alter table customers           add column if not exists org_id uuid references organizations(id);
alter table work_orders         add column if not exists org_id uuid references organizations(id);
alter table containers          add column if not exists org_id uuid references organizations(id);
alter table photos              add column if not exists org_id uuid references organizations(id);
alter table share_links         add column if not exists org_id uuid references organizations(id);
alter table publications        add column if not exists org_id uuid references organizations(id);
alter table audit_logs          add column if not exists org_id uuid references organizations(id);
-- 作業種別は共通(org_id なし)。会社専用のものを作るときだけ印を付ける。
alter table work_type_templates add column if not exists org_id uuid references organizations(id);

update customers    set org_id = (select id from organizations where name = 'MTL Japan') where org_id is null;
update audit_logs   set org_id = (select id from organizations where name = 'MTL Japan') where org_id is null;
update work_orders  w set org_id = c.org_id from customers   c where w.org_id is null and c.id = w.customer_id;
update containers   x set org_id = w.org_id from work_orders w where x.org_id is null and w.id = x.work_order_id;
update share_links  x set org_id = w.org_id from work_orders w where x.org_id is null and w.id = x.work_order_id;
update publications x set org_id = w.org_id from work_orders w where x.org_id is null and w.id = x.work_order_id;
update photos       p set org_id = c.org_id from containers  c where p.org_id is null and c.id = p.container_id;

alter table customers    alter column org_id set default my_org(), alter column org_id set not null;
alter table audit_logs   alter column org_id set default my_org(), alter column org_id set not null;
alter table work_orders  alter column org_id set not null;
alter table containers   alter column org_id set not null;
alter table share_links  alter column org_id set not null;
alter table publications alter column org_id set not null;
alter table photos       alter column org_id set not null;

create index if not exists idx_customers_org    on customers(org_id);
create index if not exists idx_work_orders_org  on work_orders(org_id);
create index if not exists idx_containers_org   on containers(org_id);
create index if not exists idx_photos_org       on photos(org_id);
create index if not exists idx_share_links_org  on share_links(org_id);
create index if not exists idx_publications_org on publications(org_id);
create index if not exists idx_audit_logs_org   on audit_logs(org_id);

-- 送られてきた org_id は使わず、必ず親の行のものにする。
create or replace function stamp_org() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'work_orders' then
    select org_id into new.org_id from customers where id = new.customer_id;
    if exists (select 1 from work_type_templates t where t.id = new.template_id and t.org_id is not null and t.org_id is distinct from new.org_id) then
      raise exception 'template belongs to another company';
    end if;
  elsif tg_table_name = 'photos' then
    select org_id into new.org_id from containers where id = new.container_id;
  else
    select org_id into new.org_id from work_orders where id = new.work_order_id;
  end if;
  return new;
end $$;
revoke all on function stamp_org() from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['work_orders','containers','photos','share_links','publications'] loop
    execute format('drop trigger if exists stamp_org on %I', t);
    execute format('create trigger stamp_org before insert or update on %I for each row execute function stamp_org()', t);
  end loop;
end $$;

-- 3) 閲覧と変更の規則 --------------------------------------------------------
-- 規則は「どれか1つでも許せば通る」ので、古い規則は名前を問わず全部外してから作り直す。
do $$
declare r record; t text;
begin
  for r in select tablename, policyname from pg_policies where schemaname = 'public'
    and tablename in ('customers','work_type_templates','work_orders','containers','photos','share_links','publications','audit_logs','organizations','memberships')
  loop execute format('drop policy %I on public.%I', r.policyname, r.tablename); end loop;

  foreach t in array array['customers','work_orders','containers','photos','share_links','publications','audit_logs'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy own_company on %I for all to authenticated using (org_id = (select my_org())) with check (org_id = (select my_org()))', t);
  end loop;
end $$;

alter table work_type_templates enable row level security;
alter table organizations       enable row level security;
alter table memberships         enable row level security;
create policy shared_or_own on work_type_templates for select to authenticated using (org_id is null or org_id = (select my_org()));
create policy own_company   on organizations       for select to authenticated using (id = (select my_org()));
create policy own_row       on memberships         for select to authenticated using (user_id = (select auth.uid()));

-- 4) 写真ファイル -----------------------------------------------------------
-- 置き場所は containers/<貨物の id>/<ファイル名>。
create or replace function captures_container(p_name text) returns uuid
language sql immutable set search_path = public as $$
  select case when p_name ~ '^containers/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[^/]+$'
    then split_part(p_name, '/', 2)::uuid end
$$;
create or replace function captures_is_mine(p_name text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from containers c where c.id = captures_container(p_name) and c.org_id = my_org())
$$;
create or replace function captures_can_upload(p_name text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from containers c join share_links l on l.work_order_id = c.work_order_id
    where c.id = captures_container(p_name) and l.kind in ('worker','driver') and l.revoked = false
      and (l.expires_at is null or l.expires_at > now()))
$$;
revoke all on function captures_is_mine(text) from public, anon;
revoke all on function captures_can_upload(text) from public;
grant execute on function captures_is_mine(text) to authenticated;
grant execute on function captures_can_upload(text) to anon, authenticated;

do $$
declare r record;
begin
  for r in select policyname from pg_policies where schemaname = 'storage' and tablename = 'objects'
    and coalesce(qual, '') || coalesce(with_check, '') like '%captures%'
  loop execute format('drop policy %I on storage.objects', r.policyname); end loop;
end $$;
create policy "captures read own company"   on storage.objects for select to authenticated using (bucket_id = 'captures' and public.captures_is_mine(name));
create policy "captures delete own company" on storage.objects for delete to authenticated using (bucket_id = 'captures' and public.captures_is_mine(name));
create policy "captures upload by link"     on storage.objects for insert to anon, authenticated with check (bucket_id = 'captures' and public.captures_can_upload(name));

-- 撮影リンクから登録する写真は、その貨物の場所にあるファイルだけを受け付ける。
create or replace function worker_insert_photo(
  p_token text, p_container_id uuid, p_slot_key text,
  p_display_path text, p_thumb_path text, p_file_hash text, p_byte_size int, p_captured_at timestamptz
) returns void language plpgsql security definer set search_path = public as $$
declare v_wo uuid; v_dir text := 'containers/' || p_container_id::text || '/';
begin
  select work_order_id into v_wo from share_links
    where token = p_token and kind = 'worker' and revoked = false
      and (expires_at is null or expires_at > now())
    limit 1;
  if v_wo is null then raise exception 'invalid token'; end if;
  if not exists (select 1 from containers where id = p_container_id and work_order_id = v_wo) then
    raise exception 'container not in work order';
  end if;
  if coalesce(left(p_display_path, length(v_dir)) <> v_dir or left(p_thumb_path, length(v_dir)) <> v_dir, true) then raise exception 'invalid path'; end if;
  insert into photos (container_id, slot_key, display_path, thumb_path, file_hash, byte_size, captured_at, status)
  values (p_container_id, p_slot_key, p_display_path, p_thumb_path, p_file_hash, p_byte_size, p_captured_at, 'uploaded');
end $$;

-- 5) 会社とアカウントの追加 ---------------------------------------------------
-- SQL Editor 専用。先に Authentication > Users でアカウントを作ってから実行する。
--   select add_company_user('会社名', 'mail@example.com');
create or replace function add_company_user(p_company text, p_email text) returns text
language plpgsql security definer set search_path = public as $$
declare v_user uuid; v_org uuid; v_cur uuid;
begin
  if coalesce(btrim(p_company), '') = '' then raise exception '会社名が空です'; end if;
  select id into v_user from auth.users where lower(email) = lower(btrim(p_email));
  if v_user is null then raise exception 'アカウントがありません: %', p_email; end if;
  insert into organizations (name) values (btrim(p_company)) on conflict (name) do nothing;
  select id into v_org from organizations where name = btrim(p_company);
  select org_id into v_cur from memberships where user_id = v_user;
  if v_cur is not null and v_cur <> v_org then raise exception '別の会社に所属しています: %', p_email; end if;
  insert into memberships (user_id, org_id) values (v_user, v_org) on conflict (user_id) do nothing;
  return btrim(p_company) || ' / ' || btrim(p_email);
end $$;
revoke all on function add_company_user(text, text) from public, anon, authenticated;

commit;

-- 確認用: 会社ごとの所属アカウント。知らないアドレスが無いか見る。
select o.name as company, u.email from organizations o left join memberships m on m.org_id = o.id left join auth.users u on u.id = m.user_id order by 1, 2;
