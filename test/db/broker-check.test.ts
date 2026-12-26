// @vitest-environment node
import lock from '../../supabase/migrations/0020_tamper_proof.sql?raw';
import keep from '../../supabase/migrations/0021_keep_sent_jobs.sql?raw';
import invites from '../../supabase/migrations/0022_invites.sql?raw';
import check from '../../supabase/migrations/0023_broker_check.sql?raw';
import { A, B, id, setup } from './live';

const dir = `containers/${id(12)}/`;
async function ready(withLink = true) {
  const s = await setup();
  await s.d.exec('alter table auth.users add column raw_user_meta_data jsonb, add column email_confirmed_at timestamptz');
  for (const m of [lock, keep, invites, check, check]) await s.d.exec(m);
  if (withLink) await s.as(A, `insert into share_links (work_order_id, token, kind) values ('${id(11)}', 'CK', 'checker')`);
  const shoot = async (n: string, slot = 'free') => {
    await s.as(null, `insert into storage.objects (bucket_id, name) values ('captures', '${dir}${n}.webp'), ('captures', '${dir}${n}t.webp')`);
    await s.as(null, `select worker_insert_photo('AW', '${id(12)}', '${slot}', '${dir}${n}.webp', '${dir}${n}t.webp', '${n}', 1, now())`);
  };
  const open = async (pin: string) => (await s.as<{ r: { state: string; key?: string } }>(null, `select check_open('CK', '${pin}') r`))[0].r;
  const list = async (key: string) => (await s.as<{ r: { photos: { id: string; display: string; state: string }[]; worker_token: string } }>(null, `select check_list('${key}') r`))[0].r;
  const seen = async (uid: string) => (await s.as<{ h: string }>(uid, 'select file_hash h from photos order by 1')).map((r) => r.h);
  const files = async (uid: string | null, key?: string) => {
    await s.d.exec(`select set_config('request.headers', '${key ? JSON.stringify({ 'x-check-key': key }) : ''}', false)`);
    try { return (await s.as<{ name: string }>(uid, 'select name from storage.objects order by 1')).map((r) => r.name.replace(dir, '')); } finally { await s.d.exec(`select set_config('request.headers', '', false)`); }
  };
  const summary = (uid: string) => s.as<Record<string, unknown>>(uid, 'select opened, pending, sent, excluded, excluded_damage, reasons from check_summary()');
  return { ...s, shoot, open, list, seen, files, summary };
}

test('the office sees only what the broker sent, plus counts and reasons', async () => {
  const { as, shoot, open, list, seen, files, summary } = await ready();
  for (const n of ['p1', 'p2']) await shoot(n);
  await shoot('p3', 'damage');
  expect(await seen(A)).toEqual(['h']);
  expect(await files(A)).toEqual(['free-h.webp']);
  expect(await summary(A)).toEqual([{ opened: false, pending: 3, sent: 0, excluded: 0, excluded_damage: 0, reasons: [] }]);
  const key = (await open('4821')).key!;
  const l = await list(key);
  expect(l.worker_token).toBe('AW');
  expect(l.photos.map((p) => p.display.replace(dir, ''))).toEqual(['p1.webp', 'p2.webp', 'p3.webp']);
  expect(await files(null, key)).toEqual(['p1.webp', 'p1t.webp', 'p2.webp', 'p2t.webp', 'p3.webp', 'p3t.webp']);
  const [a, b, c] = l.photos.map((p) => p.id);
  await expect(as(null, `select check_decide('${key}', '{}', '[{"id":"${b}","reason":" "}]')`)).rejects.toThrow(/reason is required/);
  await as(null, `select check_decide('${key}', '{${a}}', '[{"id":"${b}","reason":"ぶれ"},{"id":"${c}","reason":"ぶれ"}]')`);
  expect(await seen(A)).toEqual(['h', 'p1']);
  expect(await files(A)).toEqual(['free-h.webp', 'p1.webp', 'p1t.webp']);
  expect(await summary(A)).toEqual([{ opened: true, pending: 0, sent: 1, excluded: 2, excluded_damage: 1, reasons: [{ reason: 'ぶれ', n: 2 }] }]);
  expect(await summary(B)).toEqual([]);
  // 送ったものは取り消せない。除外したものはあとから送れる。
  await as(null, `select check_decide('${key}', '{${b}}', '[{"id":"${a}","reason":"やめる"}]')`);
  expect(await seen(A)).toEqual(['h', 'p1', 'p2']);
  expect(await as(A, `select action, actor, detail from audit_logs where entity_type = 'check' order by created_at, action`)).toEqual([
    { action: 'open', actor: 'checker', detail: {} }, { action: 'send', actor: 'checker', detail: { sent: 1, excluded: 2 } }, { action: 'send', actor: 'checker', detail: { sent: 1, excluded: 0 } }]);
  expect((await as<{ v: unknown[] }>(null, `select viewer_verify('AV') v`))[0].v).toHaveLength(3);
}, 30000);

test('the office cannot get around the broker with the link it issued', async () => {
  const { as, shoot, open, seen, files } = await ready();
  await shoot('p1');
  await open('4821');
  expect((await open('0000')).state).toBe('wrong');
  for (let i = 0; i < 4; i++) await open('0000');
  expect(await open('4821')).toEqual({ state: 'locked' });
  const photo = `(select photo_id from photo_reviews limit 1)`;
  for (const sql of [
    'select * from photo_reviews', 'select * from check_access', `update photo_reviews set state = 'sent'`, `select reset_check_pin('CK')`, `select check_job('x')`,
    `insert into share_links (work_order_id, token, kind) values ('${id(11)}', 'CK2', 'checker')`, `delete from share_links where kind = 'checker'`,
    `update share_links set kind = 'worker' where kind = 'checker'`, `update share_links set work_order_id = '${id(11)}', token = 'CK3' where kind = 'checker'`,
    `select check_decide('x', array[${photo}], '[]')`,
  ]) await expect(as(A, sql), sql).rejects.toThrow(/permission denied|locked|duplicate|invalid key/);
  await as(A, `update photos set slot_key = 'pod_doc' where file_hash = 'p1'`);
  expect(await seen(A)).toEqual(['h']);
  expect(await files(null)).toEqual([]);
  expect(await files(null, 'x')).toEqual([]);
}, 30000);

test('photos that arrived before, delivery photos and other jobs are not held; deleting the job does not reveal the rest', async () => {
  const { d, as, shoot, seen, files, summary } = await ready(false);
  await shoot('p1');
  expect(await summary(A)).toEqual([]);
  await as(A, `insert into share_links (work_order_id, token, kind) values ('${id(11)}', 'CK', 'checker')`);
  await shoot('p2');
  await as(null, `insert into storage.objects (bucket_id, name) values ('captures', '${dir}stray.webp')`);
  await as(null, `select driver_insert_photo('AD', '${id(12)}', 'pod_doc', '${dir}pod_doc-1.webp', '${dir}pod_doc-1t.webp', 'pod', 1, now())`);
  expect(await seen(A)).toEqual(['h', 'p1', 'pod']);
  expect(await files(A)).toEqual(['free-h.webp', 'p1.webp', 'p1t.webp']);
  await d.exec(`alter table publications disable trigger user; delete from publications where work_order_id = '${id(11)}'; alter table publications enable trigger user`);
  await as(A, `delete from work_orders where id = '${id(11)}'`);
  const left = await files(A);
  expect(left).toContain('p1.webp');
  expect(left).not.toContain('p2.webp');
}, 30000);
