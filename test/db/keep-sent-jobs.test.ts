// @vitest-environment node
import lock from '../../supabase/migrations/0020_tamper_proof.sql?raw';
import keep from '../../supabase/migrations/0021_keep_sent_jobs.sql?raw';
import { A, B, id, setup } from './live';

async function kept() {
  const s = await setup();
  await s.d.exec(lock); await s.d.exec(keep); await s.d.exec(keep);
  const n = async (sql: string) => (await s.d.query<{ n: number }>(`select count(*)::int n from ${sql}`)).rows[0].n;
  return { ...s, n };
}

test('a job whose report was issued cannot be deleted, not even after withdrawing it or from the SQL Editor', async () => {
  const { d, as, n } = await kept();
  const del = `delete from work_orders where id = '${id(11)}'`;
  await expect(as(A, del)).rejects.toThrow(/sent job is locked/);
  await as(A, `update share_links set revoked = true where kind = 'viewer'`);
  await as(A, `delete from share_links where work_order_id = '${id(11)}'`);
  await as(A, 'delete from publications').catch(() => {});
  await expect(as(A, del)).rejects.toThrow(/sent job is locked/);
  await expect(d.exec(del)).rejects.toThrow(/sent job is locked/);
  for (const sql of ['delete from publications', `update publications set work_order_id = '${id(21)}'`, 'truncate publications', 'truncate work_orders cascade'])
    await expect(d.exec(sql), sql).rejects.toThrow(/locked/);
  expect(await n(`photos where container_id = '${id(12)}'`)).toBe(1);
  expect(await n(`audit_logs where action = 'delete'`)).toBe(0);
}, 30000);

test('a job never sent can still be deleted, and only its own company sees the record', async () => {
  const { as, n } = await kept();
  await as(A, `insert into work_orders (id, customer_id, template_id, booking_no) select '${id(31)}', '${id(10)}', id, 'WRONG-1' from work_type_templates limit 1`);
  await as(A, `insert into containers (id, work_order_id, container_no) values ('${id(32)}', '${id(31)}', 'W-1')`);
  await as(A, `delete from work_orders where id = '${id(31)}'`);
  expect(await n(`work_orders where id = '${id(31)}'`)).toBe(0);
  const q = `select detail from audit_logs where action = 'delete'`;
  expect(await as(A, q)).toEqual([{ detail: { booking_no: 'WRONG-1', customer: '旧取引先', containers: ['W-1'], photos: [] } }]);
  expect(await as(B, q)).toEqual([]);
}, 30000);
