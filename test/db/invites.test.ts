// @vitest-environment node
import invites from '../../supabase/migrations/0022_invites.sql?raw';
import { A, B, NOBODY, id, setup } from './live';

async function ready() {
  const s = await setup();
  await s.d.exec('alter table auth.users add column raw_user_meta_data jsonb, add column email_confirmed_at timestamptz');
  await s.d.exec(invites); await s.d.exec(invites);
  const code = async (uid: string) => (await s.as<{ c: string }>(uid, 'select create_invite() c'))[0].c;
  const signUp = (n: number, email: string, invite?: string) => s.d.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)`, [id(n), email, JSON.stringify(invite === undefined ? {} : { invite })]);
  const one = async (sql: string) => (await s.d.query<Record<string, unknown>>(sql)).rows[0];
  return { ...s, code, signUp, one };
}

test('a person who opens the link joins the company that made it, once', async () => {
  const { as, code, signUp, one } = await ready();
  const c = await code(A);
  expect(await as(null, `select invite_company('${c}') n`)).toEqual([{ n: 'MTL Japan' }]);
  await signUp(50, 'mtljapan@id.mtlship.com', c);
  expect((await one(`select email_confirmed_at from auth.users where id = '${id(50)}'`)).email_confirmed_at).not.toBeNull();
  expect((await as<{ login: string }>(id(50), 'select login from list_members()')).map((m) => m.login).sort()).toEqual(['a@mtl.example', 'mtljapan@id.mtlship.com']);
  expect((await as<{ n: number }>(id(50), 'select count(*)::int n from work_orders'))[0].n).toBe(1);
  expect((await as<{ login: string }>(B, 'select login from list_members()')).map((m) => m.login)).toEqual(['b@other.example']);
  expect(await as(null, `select invite_company('${c}') n`)).toEqual([{ n: null }]);
  await expect(signUp(51, 'second@id.mtlship.com', c)).rejects.toThrow(/invite is not valid/);
  expect(await one(`select count(*)::int n from auth.users where id = '${id(51)}'`)).toEqual({ n: 0 });
}, 30000);

test('expired, made-up or mismatched links do not create an account', async () => {
  const { d, code, signUp } = await ready();
  const c = await code(A);
  await expect(signUp(50, 'who@id.mtlship.com', 'guess')).rejects.toThrow(/invite is not valid/);
  await expect(signUp(50, 'someone@example.com', c)).rejects.toThrow(/login id is not valid/);
  await expect(signUp(50, 'a@id.mtlship.com', c)).rejects.toThrow(/login id is not valid/);
  await d.exec(`update invites set expires_at = now() - interval '1 minute'`);
  await expect(signUp(50, 'late@id.mtlship.com', c)).rejects.toThrow(/invite is not valid/);
}, 30000);

test('signing up without a link gives nothing, and outsiders cannot make or read links', async () => {
  const { as, signUp, one, code } = await ready();
  await signUp(50, 'plain@id.mtlship.com');
  expect(await one(`select email_confirmed_at e, (select count(*)::int from memberships where user_id = '${id(50)}') n from auth.users where id = '${id(50)}'`)).toEqual({ e: null, n: 0 });
  await code(A);
  await expect(as(NOBODY, 'select create_invite()')).rejects.toThrow(/no company/);
  expect(await as(NOBODY, 'select * from list_members()')).toEqual([]);
  await expect(as(null, 'select create_invite()')).rejects.toThrow(/permission denied/);
  await expect(as(null, 'select * from list_members()')).rejects.toThrow(/permission denied/);
  for (const u of [A, B, null]) {
    await expect(as(u, 'select * from invites')).rejects.toThrow(/permission denied/);
    await expect(as(u, `select invite_new_company('MTL Japan')`)).rejects.toThrow(/permission denied/);
  }
}, 30000);

test('a new company starts with its own empty data', async () => {
  const { d, as, signUp } = await ready();
  const url = (await d.query<{ u: string }>(`select invite_new_company('新しい倉庫') u`)).rows[0].u;
  await signUp(50, 'newsoko@id.mtlship.com', url.split('/join/')[1]);
  expect(await as(id(50), 'select name from organizations')).toEqual([{ name: '新しい倉庫' }]);
  expect(await as(id(50), 'select id from work_orders')).toEqual([]);
}, 30000);
