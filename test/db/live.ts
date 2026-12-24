import stubs from './supabase-stubs.sql?raw';
import schema from '../../supabase/migrations/0001_core_schema.sql?raw';
import rls from '../../supabase/migrations/0003_rls.sql?raw';
import rpcs from '../../supabase/migrations/0004_worker_rpcs.sql?raw';
import viewer from '../../supabase/migrations/0007_viewer_rpc.sql?raw';
import ops from '../../supabase/migrations/0015_jp_operations.sql?raw';
import flows from '../../supabase/migrations/0016_warehouse_flows.sql?raw';
import pod from '../../supabase/migrations/0018_driver_pod.sql?raw';
import iso from '../../supabase/migrations/0019_company_isolation.sql?raw';
import s5 from '../../supabase/migrations/0005_storage_read.sql?raw';
import s6 from '../../supabase/migrations/0006_storage_worker_insert.sql?raw';
import s10 from '../../supabase/migrations/0010_storage_authenticated_insert.sql?raw';
import s17 from '../../supabase/migrations/0017_storage_delete.sql?raw';
import { freshDb } from './pglite';

export const id = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`;
export const A = id(1), B = id(2), NOBODY = id(3);
const live = `
  create table auth.users (id uuid primary key, email text);
  insert into auth.users values ('${A}', 'a@mtl.example');
  create or replace function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  create schema storage;
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text unique);
  alter table storage.objects enable row level security;
  create policy "spike anon insert" on storage.objects for insert to anon with check (bucket_id = 'captures');
`;
// 分離する前からあったデータ
const old = `
  create policy "made by hand" on photos for select to authenticated using (true);
  insert into customers (id, name) values ('${id(10)}', '旧取引先');
  insert into work_orders (id, customer_id, template_id) select '${id(11)}', '${id(10)}', id from work_type_templates limit 1;
  insert into containers (id, work_order_id, container_no) values ('${id(12)}', '${id(11)}', 'OLD-1');
  insert into share_links (work_order_id, token, kind) values ('${id(11)}', 'AW', 'worker'), ('${id(11)}', 'AD', 'driver'), ('${id(11)}', 'AV', 'viewer');
  insert into photos (container_id, slot_key, display_path, file_hash) values ('${id(12)}', 'free', 'containers/${id(12)}/free-h.webp', 'h');
  insert into publications (work_order_id, photo_manifest) values ('${id(11)}', '{"ok":1}');
  insert into audit_logs (entity_type, action) values ('work_order', 'create');
  insert into storage.objects (bucket_id, name) values ('captures', 'containers/${id(12)}/free-h.webp');
`;
const grants = `
  grant usage on schema public, storage, auth to anon, authenticated;
  grant all on all tables in schema public, storage to anon, authenticated;
`;
export const TABLES = ['customers', 'work_orders', 'containers', 'photos', 'share_links', 'publications', 'audit_logs'];

/** 0019 まで流した、本番に近い状態。A は MTL Japan、B は別の会社。 */
export async function setup() {
  const d = await freshDb([stubs, live, schema, rls, s5, s6, s10, s17, rpcs, viewer, ops, flows, pod, old, iso, grants]);
  await d.exec(`insert into auth.users values ('${B}', 'b@other.example'), ('${NOBODY}', 'x@nowhere.example'); select add_company_user('他社倉庫', 'B@other.example');`);
  const as = async <T,>(uid: string | null, sql: string): Promise<T[]> => {
    await d.exec(`select set_config('test.uid', '${uid ?? ''}', false); select set_config('request.jwt.claims', '{}', false); set role ${uid ? 'authenticated' : 'anon'};`);
    try { return (await d.query<T>(sql)).rows; } finally { await d.exec(`reset role; select set_config('request.jwt.claims', '', false);`); }
  };
  const count = async (uid: string | null, t: string) => (await as<{ n: number }>(uid, `select count(*)::int n from ${t}`))[0].n;
  // B 社の作業を、画面と同じく org_id を指定せずに作る
  await as(B, `insert into customers (id, name) values ('${id(20)}', 'B社の取引先')`);
  await as(B, `insert into work_orders (id, customer_id, template_id) select '${id(21)}', '${id(20)}', id from work_type_templates limit 1`);
  await as(B, `insert into containers (id, work_order_id, container_no) values ('${id(22)}', '${id(21)}', 'B-1')`);
  await as(B, `insert into share_links (work_order_id, token, kind) values ('${id(21)}', 'BW', 'worker')`);
  await as(B, `insert into publications (work_order_id) values ('${id(21)}')`);
  await as(B, `insert into audit_logs (entity_type, action) values ('work_order', 'create')`);
  await as(null, `select worker_insert_photo('BW', '${id(22)}', 'free', 'containers/${id(22)}/f.webp', 'containers/${id(22)}/t.webp', 'hb', 1, now())`);
  return { d, as, count };
}

export { iso };
