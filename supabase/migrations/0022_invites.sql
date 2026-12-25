-- 登録リンク。会社のメンバーが発行し、開いた人が ID とパスワードを自分で決めて、その会社に入る。
--  1) リンクは1回だけ、7日間使える
--  2) 有効なリンクから作られたアカウントだけ、メールの確認なしで使える。宛先は ID 用のものに限る
--  3) 会社への所属は、アカウントができるのと同時に DB が付ける。どちらかだけが残ることはない
-- 0019 のあとに実行する。何度流しても結果は同じ。
begin;

create table if not exists invites (
  code text primary key default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  org_id uuid not null references organizations(id) on delete cascade,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  used_by uuid references auth.users(id) on delete set null,
  used_at timestamptz
);
-- 表は直接は読めない。下の関数だけが触る。
alter table invites enable row level security;
revoke all on table invites from public, anon, authenticated;

create or replace function create_invite() returns text
language plpgsql security definer set search_path = public as $$
declare v_code text;
begin
  if my_org() is null then raise exception 'no company'; end if;
  insert into invites (org_id, created_by) values (my_org(), auth.uid()) returning code into v_code;
  return v_code;
end $$;

-- 開いた人に見せるのは会社名だけ。使えないリンクなら null。
create or replace function invite_company(p_code text) returns text
language sql stable security definer set search_path = public as $$
  select o.name from invites i join organizations o on o.id = i.org_id
  where i.code = p_code and i.used_at is null and i.expires_at > now()
$$;

create or replace function list_members() returns table (login text, joined_at timestamptz)
language sql stable security definer set search_path = public as $$
  select u.email::text, m.created_at from memberships m join auth.users u on u.id = m.user_id
  where m.org_id = my_org() order by m.created_at, u.email
$$;

-- SQL Editor 専用。新しい会社の最初の1人を招く:  select invite_new_company('会社名');
create or replace function invite_new_company(p_company text) returns text
language plpgsql security definer set search_path = public as $$
declare v_org uuid; v_code text;
begin
  if coalesce(btrim(p_company), '') = '' then raise exception '会社名が空です'; end if;
  insert into organizations (name) values (btrim(p_company)) on conflict (name) do nothing;
  select id into v_org from organizations where name = btrim(p_company);
  insert into invites (org_id) values (v_org) returning code into v_code;
  return 'https://cntr.mtlship.com/join/' || v_code;
end $$;

create or replace function check_invite() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_code text := new.raw_user_meta_data->>'invite';
begin
  if v_code is null then return new; end if;
  if invite_company(v_code) is null then raise exception 'invite is not valid'; end if;
  if new.email !~ '^[a-z0-9][a-z0-9._-]{2,30}@id\.mtlship\.com$' then raise exception 'login id is not valid'; end if;
  new.email_confirmed_at := now();
  return new;
end $$;

create or replace function use_invite() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_code text := new.raw_user_meta_data->>'invite'; v_org uuid;
begin
  if v_code is null then return null; end if;
  -- 同時に2人が使っても、通るのは1人だけ。
  update invites set used_by = new.id, used_at = now()
    where code = v_code and used_at is null and expires_at > now() returning org_id into v_org;
  if v_org is null then raise exception 'invite is not valid'; end if;
  insert into memberships (user_id, org_id) values (new.id, v_org);
  return null;
end $$;

drop trigger if exists check_invite on auth.users;
drop trigger if exists use_invite on auth.users;
create trigger check_invite before insert on auth.users for each row execute function check_invite();
create trigger use_invite after insert on auth.users for each row execute function use_invite();

revoke all on function create_invite(), list_members(), invite_company(text), invite_new_company(text), check_invite(), use_invite() from public, anon, authenticated;
grant execute on function create_invite(), list_members() to authenticated;
grant execute on function invite_company(text) to anon, authenticated;

commit;

-- 確認用: ok と、いまのメンバー数が出れば終わり。
select 'ok' as result, (select count(*) from memberships) as members, (select count(*) from invites) as invites;
