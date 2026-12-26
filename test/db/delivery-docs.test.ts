// @vitest-environment node
import stubs from './supabase-stubs.sql?raw';
import schema from '../../supabase/migrations/0001_core_schema.sql?raw';
import rpcs from '../../supabase/migrations/0004_worker_rpcs.sql?raw';
import viewer from '../../supabase/migrations/0007_viewer_rpc.sql?raw';
import ops from '../../supabase/migrations/0015_jp_operations.sql?raw';
import flows from '../../supabase/migrations/0016_warehouse_flows.sql?raw';
import driver from '../../supabase/migrations/0018_driver_pod.sql?raw';
import docs from '../../supabase/migrations/0024_delivery_docs.sql?raw';
import { freshDb } from './pglite';

const WO = '33333333-3333-3333-3333-333333333333';
const CT = '44444444-4444-4444-4444-444444444444';
const seed = `
  insert into customers (id,name) values ('11111111-1111-1111-1111-111111111111','C');
  insert into work_type_templates (id,name,anchor_type,route) values ('22222222-2222-2222-2222-222222222222','T','control_no','X');
  insert into work_orders (id,customer_id,template_id) values ('${WO}','11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222');
  insert into containers (id,work_order_id,container_no) values ('${CT}','${WO}','IN-1');
  insert into share_links (work_order_id,token,kind) values ('${WO}','DRV','driver');`;
const put = (slot: string) => `select driver_insert_photo('DRV','${CT}','${slot}','containers/${CT}/${slot}-h.webp','containers/${CT}/${slot}-h-t.webp','h',1,now())`;

test('existing jobs need no CMR; once asked for, the driver link takes it separately from the POD', async () => {
  const d = await freshDb([stubs, schema, rpcs, viewer, ops, flows, driver, seed, docs, docs]);
  const boot = async () => (await d.query<{ j: { need_cmr: boolean; containers: Record<string, number>[] } }>("select driver_bootstrap('DRV') j")).rows[0].j;
  expect((await boot()).need_cmr).toBe(false);
  await d.query(`update work_orders set need_cmr = true, docs_due = '2027-01-10' where id = '${WO}'`);
  await d.query(put('pod_cmr')); await d.query(put('pod_cmr'));
  const j = await boot();
  expect(j.need_cmr).toBe(true);
  expect(j.containers[0]).toMatchObject({ cargo: 0, doc: 0, cmr: 1 });
  await expect(d.query(put('wh_label'))).rejects.toThrow(/invalid slot/);
});
