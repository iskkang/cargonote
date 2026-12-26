// @vitest-environment node
import lock from '../../supabase/migrations/0020_tamper_proof.sql?raw';
import docs from '../../supabase/migrations/0024_delivery_docs.sql?raw';
import check from '../../supabase/migrations/0025_confirm_docs.sql?raw';
import { A, B, NOBODY, id, setup } from './live';

test('only the own company can confirm a document, it is logged once, and re-sorting the photo cancels it', async () => {
  const { d, as } = await setup();
  for (const s of [lock, docs, check, check]) await d.exec(s);
  const dir = `containers/${id(12)}/pod_`;
  for (const s of ['pod_cmr', 'pod_cargo']) await as(null, `select driver_insert_photo('AD', '${id(12)}', '${s}', '${dir}${s}.webp', '${dir}${s}t.webp', '${s}', 1, now())`);
  const pid = async (s: string) => (await d.query<{ id: string }>(`select id from photos where file_hash = '${s}'`)).rows[0].id;
  const cmr = await pid('pod_cmr');
  const go = `select confirm_document('${cmr}')`;
  await expect(as(B, go)).rejects.toThrow(/not found/);
  await expect(as(NOBODY, go)).rejects.toThrow(/not found/);
  await expect(as(null, go)).rejects.toThrow(/permission denied/);
  await expect(as(A, `select confirm_document('${await pid('pod_cargo')}')`)).rejects.toThrow(/not a document/);
  await as(A, go); await as(A, go);
  expect(await as(A, 'select photo_id, checked_by from doc_checks')).toEqual([{ photo_id: cmr, checked_by: 'a@mtl.example' }]);
  expect(await as(B, 'select 1 from doc_checks')).toEqual([]);
  const logs = await as<{ actor: string; detail: unknown }>(A, `select actor, detail from audit_logs where entity_type = 'doc_checks'`);
  expect(logs).toEqual([{ actor: 'a@mtl.example', detail: { slot_key: 'pod_cmr', hash: 'pod_cmr' } }]);
  for (const q of [`insert into doc_checks (photo_id, org_id) select '${cmr}', my_org()`, `update doc_checks set checked_by = 'x'`, 'delete from doc_checks']) await expect(as(A, q), q).rejects.toThrow(/permission denied/);
  await as(A, `update photos set slot_key = 'unused' where id = '${cmr}'`);
  expect(await as(A, 'select 1 from doc_checks')).toEqual([]);
  await as(A, `update photos set slot_key = 'pod_cmr' where id = '${cmr}'`); await as(A, go);
  await as(A, `delete from work_orders where id = '${id(11)}'`).catch(async () => { await d.exec(`delete from work_orders where id = '${id(11)}'`); });
  expect((await d.query('select 1 from doc_checks')).rows).toEqual([]);
}, 30000);
