// @vitest-environment node
import lock from '../../supabase/migrations/0020_tamper_proof.sql?raw';
import { A, B, id, setup } from './live';

const dir = `containers/${id(12)}/`;
async function locked() {
  const s = await setup();
  await s.d.exec(lock); await s.d.exec(lock); // 2回流しても同じ
  await s.d.exec('grant all on all tables in schema public, storage to anon, authenticated;');
  const n = async (sql: string) => (await s.d.query<{ n: number }>(`select count(*)::int n from ${sql}`)).rows[0].n;
  return { ...s, n };
}
const shoot = `select worker_insert_photo('AW', '${id(12)}', 'free', '${dir}n.webp', '${dir}nt.webp', 'new-hash', 1, '2020-01-01')`;

test('a photo cannot be replaced, re-dated, moved, added by hand or deleted; only its place can be sorted', async () => {
  const { d, as, n } = await locked();
  await as(null, shoot);
  const row = (await as<{ late: boolean; phone: string }>(A, `select created_at > now() - interval '1 minute' as late, captured_at::text phone from photos where file_hash = 'new-hash'`))[0];
  expect(row.late).toBe(true); expect(row.phone).toContain('2020-01-01');
  for (const set of [`file_hash = 'x'`, `display_path = 'x'`, `created_at = '2020-01-01'`, `captured_at = now()`, `status = 'soft_deleted'`, `container_id = '${id(22)}'`])
    await expect(as(A, `update photos set ${set} where file_hash = 'new-hash'`), set).rejects.toThrow(/locked|row-level/);
  await expect(as(A, `delete from containers where id = '${id(12)}'`)).rejects.toThrow(/locked/);
  await as(A, `delete from photos where file_hash = 'new-hash'`).catch(() => {});
  await expect(as(A, `insert into photos (container_id, file_hash) values ('${id(12)}', 'fake')`)).rejects.toThrow(/row-level/);
  await expect(d.exec(`delete from photos where file_hash = 'new-hash'`)).rejects.toThrow(/locked/); // SQL Editor からでも
  expect(await n(`photos where file_hash = 'new-hash'`)).toBe(1);
  await as(A, `update photos set slot_key = 'damage' where file_hash = 'new-hash'`);
  expect(await n(`photos where slot_key = 'damage'`)).toBe(1);
}, 30000);

test('every change is recorded with who did it, and the record cannot be edited, forged or erased', async () => {
  const { d, as, n } = await locked();
  await as(null, shoot);
  await as(A, `update photos set slot_key = 'damage' where file_hash = 'new-hash'`);
  await as(A, `update work_orders set booking_no = 'BK-9' where id = '${id(11)}'`);
  await as(null, `select worker_update_container('AW', '${id(12)}', 'NEW-1', 'S1')`);
  const logs = await as<{ entity_type: string; action: string; actor: string; detail: Record<string, unknown> }>(A, `select entity_type, action, actor, detail from audit_logs where work_order_id = '${id(11)}' order by created_at`);
  expect(logs.map((l) => [l.entity_type, l.action, l.actor])).toEqual([['photos', 'create', 'link'], ['photos', 'update', 'a@mtl.example'], ['work_orders', 'update', 'a@mtl.example'], ['containers', 'update', 'link']]);
  expect(logs[1].detail).toEqual({ slot_key: ['free', 'damage'], hash: 'new-hash' });
  expect(logs[2].detail).toEqual({ booking_no: [null, 'BK-9'] });
  expect(await as(B, `select 1 from audit_logs where work_order_id = '${id(11)}'`)).toEqual([]);
  const before = await n('audit_logs');
  await expect(as(A, `insert into audit_logs (entity_type, action) values ('photos', 'fake')`)).rejects.toThrow(/row-level/);
  await as(A, 'delete from audit_logs'); await as(A, `update audit_logs set actor = 'x'`);
  for (const sql of ['delete from audit_logs', `update audit_logs set actor = 'x'`, 'truncate audit_logs']) await expect(d.exec(sql)).rejects.toThrow(/log is locked/);
  expect(await n('audit_logs')).toBe(before);
}, 30000);

test('photo files: no deleting while the job exists; after the job is deleted only its own company can, and the log keeps the hashes', async () => {
  const { as, n } = await locked();
  const file = `${dir}free-h.webp`;
  await as(A, `delete from storage.objects where name = '${file}'`);
  await as(A, `update storage.objects set name = 'x' where name = '${file}'`);
  expect(await n(`storage.objects where name = '${file}'`)).toBe(1);
  await as(A, `delete from work_orders where id = '${id(11)}'`);
  expect(await n(`photos where container_id = '${id(12)}'`)).toBe(0);
  await as(B, `delete from storage.objects where name = '${file}'`);
  expect(await n(`storage.objects where name = '${file}'`)).toBe(1);
  await as(A, `delete from storage.objects where name = '${file}'`);
  expect(await n(`storage.objects where name = '${file}'`)).toBe(0);
  const [log] = await as<{ actor: string; detail: { customer: string; photos: { hash: string }[] } }>(A, `select actor, detail from audit_logs where action = 'delete'`);
  expect(log.actor).toBe('a@mtl.example'); expect(log.detail.customer).toBe('旧取引先'); expect(log.detail.photos.map((p) => p.hash)).toEqual(['h']);
}, 30000);

test('an issued report cannot be changed; its reader can fetch the values recorded on arrival', async () => {
  const { as, n } = await locked();
  await as(A, `update publications set photo_manifest = '{"ok":2}'`); await as(A, 'delete from publications');
  expect(await n(`publications where photo_manifest = '{"ok":1}'`)).toBe(1);
  await as(A, `insert into publications (work_order_id, photo_manifest) values ('${id(11)}', '{"ok":3}')`);
  const [r] = await as<{ v: { hash: string; received_at: string }[] }>(null, `select viewer_verify('AV') v`);
  expect(r.v).toEqual([{ hash: 'h', received_at: expect.any(String) }]);
  expect((await as<{ v: unknown }>(null, `select viewer_verify('AW') v`))[0].v).toEqual([]);
  expect((await as<{ v: unknown }>(null, `select driver_bootstrap('AD') is not null v`))[0].v).toBe(true);
}, 30000);
