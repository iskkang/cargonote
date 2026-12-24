// @vitest-environment node
import stubs from './supabase-stubs.sql?raw';
import schema from '../../supabase/migrations/0001_core_schema.sql?raw';
import rpcs from '../../supabase/migrations/0004_worker_rpcs.sql?raw';
import viewer from '../../supabase/migrations/0007_viewer_rpc.sql?raw';
import ops from '../../supabase/migrations/0015_jp_operations.sql?raw';
import flows from '../../supabase/migrations/0016_warehouse_flows.sql?raw';
import driver from '../../supabase/migrations/0018_driver_pod.sql?raw';
import { freshDb } from './pglite';

const WO = '33333333-3333-3333-3333-333333333333';
const CT = '44444444-4444-4444-4444-444444444444';
const OTHER = '55555555-5555-5555-5555-555555555555';
const seed = `
  insert into customers (id,name) values ('11111111-1111-1111-1111-111111111111','秘密の荷主');
  insert into work_type_templates (id,name,anchor_type,route) values ('22222222-2222-2222-2222-222222222222','T','control_no','X');
  insert into work_orders (id,customer_id,template_id,cargo_name,cargo_qty,cargo_unit,status) values ('${WO}','11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222','雑貨',24,'CT','published');
  insert into containers (id,work_order_id,container_no) values ('${CT}','${WO}','IN-1');
  insert into share_links (work_order_id,token,kind) values ('${WO}','DRV','driver'), ('${WO}','WRK','worker');
  insert into share_links (work_order_id,token,kind,expires_at) values ('${WO}','OLD','driver', now() - interval '1 day');`;
const db = () => freshDb([stubs, schema, rpcs, viewer, ops, flows, driver, driver, seed]);
const put = (tok: string, slot: string, hash = 'h', ct = CT, dir = CT) =>
  `select driver_insert_photo('${tok}','${ct}','${slot}','containers/${dir}/${slot}-${hash}.webp','containers/${dir}/${slot}-${hash}-thumb.webp','${hash}',1,now())`;

test('driver gets only the number and cargo, even after the warehouse report was issued', async () => {
  const d = await db();
  const r = await d.query<{ j: Record<string, unknown> }>("select driver_bootstrap('DRV') j");
  expect(r.rows[0].j).toEqual({ booking_no: null, delivery_place: null, cargo_name: '雑貨', cargo_qty: 24, cargo_unit: 'CT', containers: [{ id: CT, container_no: 'IN-1', cargo: 0, doc: 0 }] });
  await d.query(put('DRV', 'pod_cargo')); await d.query(put('DRV', 'pod_doc')); await d.query(put('DRV', 'pod_doc'));
  const s = await d.query<{ j: { containers: unknown[] } }>("select driver_bootstrap('DRV') j");
  expect(s.rows[0].j.containers).toEqual([{ id: CT, container_no: 'IN-1', cargo: 1, doc: 1 }]);
});

test('links do not cross over: driver and worker links only open their own screens', async () => {
  const d = await db();
  for (const q of ["driver_bootstrap('WRK')", "driver_bootstrap('OLD')", "worker_bootstrap('DRV')", "viewer_bootstrap('DRV')"])
    expect((await d.query<{ j: unknown }>(`select ${q} j`)).rows[0].j).toBeNull();
  await expect(d.query(put('WRK', 'pod_doc'))).rejects.toThrow(/invalid token/);
  await expect(d.query(put('OLD', 'pod_doc'))).rejects.toThrow(/invalid token/);
  await expect(d.query(`select * from worker_list_photos('DRV','${CT}')`)).rejects.toThrow(/invalid token/);
});

test('refuses other slots, other cargo and paths of other cargo', async () => {
  const d = await db();
  await expect(d.query(put('DRV', 'wh_label'))).rejects.toThrow(/invalid slot/);
  await expect(d.query(put('DRV', 'pod_doc', 'h', OTHER, OTHER))).rejects.toThrow(/not in work order/);
  await expect(d.query(put('DRV', 'pod_doc', 'h', CT, OTHER))).rejects.toThrow(/invalid path/);
  await expect(d.query(`select driver_insert_photo('DRV','${CT}','pod_doc',null,null,'h',1,now())`)).rejects.toThrow(/invalid path/);
});

test('adds the delivery template once', async () => {
  const d = await db();
  const r = await d.query<{ n: number }>("select count(*)::int n from work_type_templates where rules->>'flow'='delivery'");
  expect(r.rows[0].n).toBe(1);
});
