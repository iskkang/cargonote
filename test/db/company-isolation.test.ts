// @vitest-environment node
import { A, B, NOBODY, TABLES, id, iso, setup } from './live';

test('existing data and accounts go to MTL Japan, and each company sees only its own rows', async () => {
  const { d, as, count } = await setup();
  for (const t of TABLES) {
    expect((await d.query<{ n: number }>(`select count(*)::int n from ${t} where org_id is null`)).rows[0].n).toBe(0);
    const [a, b] = [await as<{ org_id: string }>(A, `select org_id from ${t}`), await as<{ org_id: string }>(B, `select org_id from ${t}`)];
    expect(a.length, t).toBeGreaterThan(0); expect(b.length, t).toBeGreaterThan(0);
    expect(new Set(a.map((r) => r.org_id)).size).toBe(1);
    expect(new Set([...a, ...b].map((r) => r.org_id)).size).toBe(2);
    expect(await count(NOBODY, t)).toBe(0);
    expect(await count(null, t)).toBe(0);
  }
  expect(await as(A, 'select name from organizations')).toEqual([{ name: 'MTL Japan' }]);
  expect(await as(B, 'select name from organizations')).toEqual([{ name: '他社倉庫' }]);
  expect(await count(B, 'work_type_templates')).toBeGreaterThan(0);
  expect(await count(B, 'memberships')).toBe(1);
}, 30000);

test('another company cannot change, delete, attach to, or take over rows', async () => {
  const { d, as } = await setup();
  await as(B, `update work_orders set status = 'draft' where id = '${id(11)}'`);
  await as(B, `delete from photos where container_id = '${id(12)}'`);
  await as(B, `delete from customers where id = '${id(10)}'`);
  expect((await as<{ n: number }>(B, `select count(*)::int n from work_orders where id = '${id(11)}'`))[0].n).toBe(0);
  expect((await d.query<{ n: number }>(`select count(*)::int n from photos where container_id = '${id(12)}'`)).rows[0].n).toBe(1);
  const mtl = (await d.query<{ id: string }>(`select id from organizations where name = 'MTL Japan'`)).rows[0].id;
  const deny = (sql: string) => expect(as(B, sql)).rejects.toThrow(/row-level security|permission denied/);
  await deny(`insert into containers (work_order_id, container_no) values ('${id(11)}', 'X')`);
  await deny(`insert into share_links (work_order_id, token, kind) values ('${id(11)}', 'STEAL', 'worker')`);
  await deny(`insert into work_orders (customer_id, template_id) select '${id(10)}', id from work_type_templates limit 1`);
  await deny(`insert into customers (name, org_id) values ('x', '${mtl}')`);
  await deny(`update customers set org_id = '${mtl}' where id = '${id(20)}'`);
  await deny(`update containers set work_order_id = '${id(11)}' where id = '${id(22)}'`);
  await deny(`insert into memberships (user_id, org_id) values ('${NOBODY}', '${mtl}')`);
  await deny(`select add_company_user('MTL Japan', 'b@other.example')`);
  await as(B, `update memberships set org_id = '${mtl}'`);
  expect(await as(B, 'select name from organizations')).toEqual([{ name: '他社倉庫' }]);
  // 指定しても、印は必ず親の会社のものになる
  await as(B, `insert into containers (id, work_order_id, container_no, org_id) values ('${id(23)}', '${id(21)}', 'B-2', '${mtl}')`);
  expect((await as<{ n: number }>(B, `select count(*)::int n from containers where id = '${id(23)}'`))[0].n).toBe(1);
}, 30000);

test('photo files: read and delete only your own; upload only where a live link exists', async () => {
  const { d, as } = await setup();
  const mine = `containers/${id(12)}/free-h.webp`, theirs = `containers/${id(22)}/f.webp`;
  const up = (uid: string | null, name: string) => as(uid, `insert into storage.objects (bucket_id, name) values ('captures', '${name}')`);
  await up(null, theirs);
  const names = async (uid: string) => (await as<{ name: string }>(uid, 'select name from storage.objects')).map((r) => r.name);
  expect(await names(A)).toEqual([mine]);
  expect(await names(B)).toEqual([theirs]);
  expect(await names(NOBODY)).toEqual([]);
  await as(B, `delete from storage.objects where name = '${mine}'`);
  expect(await names(A)).toEqual([mine]);
  await expect(up(null, 'loose.webp')).rejects.toThrow(/row-level security/);
  await expect(up(null, `containers/${id(99)}/a.webp`)).rejects.toThrow(/row-level security/);
  await d.exec(`update share_links set revoked = true where token = 'BW'`);
  await expect(up(null, `containers/${id(22)}/late.webp`)).rejects.toThrow(/row-level security/);
  await as(B, `delete from storage.objects where name = '${theirs}'`);
  expect(await names(B)).toEqual([]);
}, 30000);

test('worker, driver and customer links keep working without a login', async () => {
  const { as } = await setup();
  const dir = `containers/${id(12)}/`;
  expect((await as<{ b: { containers: unknown[] } }>(null, `select worker_bootstrap('AW') b`))[0].b.containers).toHaveLength(1);
  await as(null, `select worker_insert_photo('AW', '${id(12)}', 'free', '${dir}n.webp', '${dir}nt.webp', 'n', 1, now())`);
  await as(null, `select driver_insert_photo('AD', '${id(12)}', 'pod_doc', '${dir}pod_doc-1.webp', '${dir}pod_doc-1t.webp', 'p', 1, now())`);
  expect((await as<{ n: number }>(A, 'select count(*)::int n from photos'))[0].n).toBe(3);
  expect((await as<{ n: number }>(B, 'select count(*)::int n from photos'))[0].n).toBe(1);
  expect((await as<{ v: unknown }>(null, `select viewer_bootstrap('AV') v`))[0].v).toEqual({ ok: 1 });
  await expect(as(null, `select worker_insert_photo('BW', '${id(22)}', 'free', '${dir}n.webp', '${dir}nt.webp', 'n', 1, now())`)).rejects.toThrow(/invalid path/);
}, 30000);

test('running it twice changes nothing, and an account cannot be moved by mistake', async () => {
  const { d, as } = await setup();
  await d.exec(iso);
  expect(await as(NOBODY, 'select name from organizations')).toEqual([]);
  expect((await as<{ n: number }>(A, 'select count(*)::int n from work_orders'))[0].n).toBe(1);
  await expect(d.exec(`select add_company_user('MTL Japan', 'b@other.example')`)).rejects.toThrow(/別の会社/);
  await expect(d.exec(`select add_company_user('MTL Japan', 'none@example.com')`)).rejects.toThrow(/アカウントがありません/);
}, 30000);
