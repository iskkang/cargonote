// @vitest-environment node
import stubs from './supabase-stubs.sql?raw';
import schema from '../../supabase/migrations/0001_core_schema.sql?raw';
import rpcs from '../../supabase/migrations/0004_worker_rpcs.sql?raw';
import ops from '../../supabase/migrations/0015_jp_operations.sql?raw';
import flows from '../../supabase/migrations/0016_warehouse_flows.sql?raw';
import { freshDb } from './pglite';

const WO = '33333333-3333-3333-3333-333333333333';
const CT = '44444444-4444-4444-4444-444444444444';
const seed = `
  insert into customers (id,name) values ('11111111-1111-1111-1111-111111111111','C');
  insert into work_type_templates (id,name,anchor_type,route) values ('22222222-2222-2222-2222-222222222222','T','container_no','TCR');
  insert into work_orders (id,customer_id,template_id) values ('${WO}','11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222');
  insert into containers (id,work_order_id,container_no) values ('${CT}','${WO}','番号未定');
  insert into share_links (work_order_id,token,kind) values ('${WO}','GOODTOK','worker');`;
const db = () => freshDb([stubs, schema, rpcs, ops, flows, ops, flows, seed]); // ops を2回流しても壊れないこと

test('adds columns and exactly one warehouse template, re-runnable', async () => {
  const d = await db();
  await d.query(`update work_orders set booking_no='B', vessel='V', cut_date='2027-01-08'`);
  const r = await d.query<{ n: number }>("select count(*)::int n from work_type_templates where route='倉庫'");
  expect(r.rows[0].n).toBe(1);
});

test('worker reports container and seal numbers; bad token and published jobs are refused', async () => {
  const d = await db();
  await d.query(`select worker_update_container('GOODTOK','${CT}','tclu 1234567',' S1 ')`);
  const get = async () => (await d.query<{ container_no: string; seal_no: string | null }>('select container_no, seal_no from containers')).rows[0];
  expect(await get()).toEqual({ container_no: 'TCLU1234567', seal_no: 'S1' });
  await d.query(`select worker_update_container('GOODTOK','${CT}','','S2')`);
  expect(await get()).toEqual({ container_no: 'TCLU1234567', seal_no: 'S2' });
  await expect(d.query(`select worker_update_container('NOPE','${CT}','X','')`)).rejects.toThrow(/invalid token/);
  await d.query(`update work_orders set status='published'`);
  await expect(d.query(`select worker_update_container('GOODTOK','${CT}','X','')`)).rejects.toThrow(/published/);
});

test('adds the five flow templates once with the right photos, and turns the warehouse one into storage only', async () => {
  const d = await db();
  const r = await d.query<{ flow: string; n: number; anchor_type: string; first: string }>("select rules->>'flow' flow, jsonb_array_length(required_photos) n, anchor_type, required_photos->0->>'key' first from work_type_templates where rules ? 'flow' order by 1");
  expect(r.rows).toEqual([
    { flow: 'export_air', n: 6, anchor_type: 'control_no', first: 'wh_arrival' },
    { flow: 'export_fcl', n: 12, anchor_type: 'container_no', first: 'wh_arrival' },
    { flow: 'export_lcl', n: 6, anchor_type: 'control_no', first: 'wh_arrival' },
    { flow: 'import_fcl', n: 10, anchor_type: 'container_no', first: 'dv_closed' },
    { flow: 'import_lcl', n: 6, anchor_type: 'control_no', first: 'wh_arrival' },
    { flow: 'storage', n: 6, anchor_type: 'control_no', first: 'wh_arrival' },
  ]);
});

test('worker checks merge, and bad input is refused', async () => {
  const d = await db();
  await d.query(`select worker_save_checks('GOODTOK','${CT}','{"arrival.qty":{"v":"12"}}')`);
  await d.query(`select worker_save_checks('GOODTOK','${CT}','{"arrival.outer":{"v":"ng"}}')`);
  const r = await d.query<{ checks: object }>('select checks from containers');
  expect(r.rows[0].checks).toEqual({ 'arrival.qty': { v: '12' }, 'arrival.outer': { v: 'ng' } });
  await expect(d.query(`select worker_save_checks('GOODTOK','${CT}','[1]')`)).rejects.toThrow(/invalid checks/);
  await expect(d.query(`select worker_save_checks('NOPE','${CT}','{}')`)).rejects.toThrow(/invalid token/);
});
