import { deletedNo, type AdminRepo, type CheckSummary, type NewPhoto, type NewWorkOrder } from './repo';
import type { DbPort } from './db';
import { parseTemplate, type RawTemplateRow } from '../domain/template';
import { rowToContainer, rowToCustomer, rowToPhoto, rowToWorkOrder } from './supabaseMappers';
import { flowOf, progressOf } from '../domain/flows';
import { kindOf } from '../domain/workKind';
import { randomToken } from './token';
import type { WorkOrderReview } from '../domain/review';
import { podSummary, POD } from '../domain/pod';
import { latestPerSlot, DAMAGE_SLOT, FREE_SLOT } from '../domain/review';
import type { ViewerManifest } from '../domain/viewer';
import { supabase } from '../lib/supabase';

/** 船積み情報の列。未入力なら送らない(列が無い環境でも作業を作れるようにするため)。 */
function shipping(i: Pick<NewWorkOrder, 'bookingNo' | 'vessel' | 'cutDate' | 'cargoName' | 'cargoQty' | 'cargoUnit'>) {
  const out: Record<string, unknown> = {};
  if (i.bookingNo !== undefined) out.booking_no = i.bookingNo;
  if (i.vessel !== undefined) out.vessel = i.vessel;
  if (i.cutDate !== undefined) out.cut_date = i.cutDate;
  if (i.cargoName !== undefined) out.cargo_name = i.cargoName;
  if (i.cargoQty !== undefined) out.cargo_qty = i.cargoQty;
  if (i.cargoUnit !== undefined) out.cargo_unit = i.cargoUnit;
  return out;
}

/** ドライバー用リンクの有効日数。配達が終わったあとまで使われないようにする。 */
const DRIVER_DAYS = 30;
const driverAlive = (l: Record<string, unknown>) => l.kind === 'driver' && l.revoked !== true && (!l.expires_at || Date.parse(String(l.expires_at)) > Date.now());

/** 確認の仕組みがまだ無い DB や、通信できないときは空。一覧そのものは止めない。 */
async function fetchChecks(): Promise<CheckSummary[]> {
  try {
    const { data, error } = await supabase.rpc('check_summary');
    if (error) return [];
    return ((data ?? []) as Record<string, unknown>[]).map((r) => ({ orderId: String(r.work_order_id), opened: r.opened === true, pending: Number(r.pending), sent: Number(r.sent), excluded: Number(r.excluded), excludedDamage: Number(r.excluded_damage), reasons: (r.reasons ?? []) as { reason: string; n: number }[] }));
  } catch { return []; }
}

export function createSupabaseAdminRepo(db: DbPort): AdminRepo {
  return {
    async getCompanyName() {
      // 自分の会社の行だけが返る。表がまだ無い・通信できないときは、画面を止めない。
      try { const [row] = await db.select('organizations'); return row ? String(row.name) : null; } catch { return undefined; }
    },
    async listMembers() {
      const { data, error } = await supabase.rpc('list_members');
      if (error) throw new Error(error.message);
      return ((data ?? []) as { login: string; joined_at: string }[]).map((m) => ({ login: m.login, joinedAt: m.joined_at }));
    },
    async createInvite() {
      const { data, error } = await supabase.rpc('create_invite');
      if (error) throw new Error(error.message);
      return String(data);
    },
    async listCustomers() {
      return (await db.select('customers')).map(rowToCustomer);
    },
    async createCustomer(input) {
      const [row] = await db.insert('customers', {
        name: input.name, contact_name: input.contactName, phone: input.phone, email: input.email,
      });
      if (!row) throw new Error('customer insert returned no row (check RLS)');
      return rowToCustomer(row);
    },
    async updateCustomer(id, input) {
      const [row] = await db.update('customers', { col: 'id', val: id }, {
        name: input.name, contact_name: input.contactName, phone: input.phone, email: input.email,
      });
      if (!row) throw new Error('customer update returned no row');
      return rowToCustomer(row);
    },
    async deleteCustomer(id) {
      await db.delete('customers', { col: 'id', val: id });
    },
    async listTemplates() {
      return (await db.select('work_type_templates')).map((r) => parseTemplate(r as unknown as RawTemplateRow));
    },
    async listWorkOrders() {
      return (await db.select('work_orders')).map(rowToWorkOrder);
    },
    async listWorkOrderSummaries() {
      // Bulk-fetch everything in parallel (6 queries total) instead of N+1 per order/container.
      const [orderRows, custRows, tplRows, contRows, photoRows, linkRows, checks] = await Promise.all([
        db.select('work_orders'), db.select('customers'), db.select('work_type_templates'),
        db.select('containers'), db.select('photos'), db.select('share_links'), fetchChecks(),
      ]);
      const orders = orderRows.map(rowToWorkOrder);
      const customers = custRows.map(rowToCustomer);
      const templates = tplRows.map((r) => parseTemplate(r as unknown as RawTemplateRow));
      const containers = contRows.map(rowToContainer);
      const photos = photoRows.map(rowToPhoto);
      const driven = new Set(linkRows.filter((l) => l.kind === 'driver').map((l) => String(l.work_order_id)));
      const issued = new Set(linkRows.filter((l) => l.kind === 'viewer').map((l) => String(l.work_order_id)));
      return orders.map((o) => {
        const tpl = templates.find((t) => t.id === o.templateId);
        const reqKeys = new Set(tpl ? tpl.requiredPhotos.filter((s) => s.required).map((s) => s.key) : []);
        const conts = containers.filter((c) => c.workOrderId === o.id);
        const required = (reqKeys.size || (tpl?.minCount ?? 0)) * Math.max(conts.length, 1);
        const cids = new Set(conts.map((c) => c.id));
        const mine = photos.filter((p) => cids.has(p.containerId) && p.status === 'uploaded' && p.slotKey);
        const captured = new Set(mine.filter((p) => reqKeys.has(p.slotKey as string)).map((p) => `${p.containerId}:${p.slotKey}`));
        const damageCount = mine.filter((p) => p.slotKey === DAMAGE_SLOT || p.slotKey === POD.ng).length;
        const containerNo = conts.length ? conts[0].containerNo + (conts.length > 1 ? ` ほか${conts.length - 1}件` : '') : '—';
        return { order: o, customerName: customers.find((c) => c.id === o.customerId)?.name ?? o.customerId, route: tpl?.route ?? null, kind: kindOf(tpl), flow: flowOf(tpl), progress: progressOf(tpl, o, conts, mine), containerNo, requiredCount: required, capturedCount: captured.size, damageCount, freeCount: mine.filter((p) => p.slotKey === FREE_SLOT).length, pod: podSummary(conts, mine), driverLink: driven.has(o.id), issued: issued.has(o.id), check: checks.find((c) => c.orderId === o.id) };
      });
    },
    async createWorkOrder(input: NewWorkOrder) {
      const [orderRow] = await db.insert('work_orders', {
        customer_id: input.customerId, template_id: input.templateId, work_date: input.workDate,
        status: 'sent', assignee_name: input.assigneeName, assignee_contact: input.assigneeContact, assignee_email: input.assigneeEmail ?? null,
        planned_container_type: input.plannedContainerType ?? null, planned_container_count: input.plannedContainerCount ?? null,
        ...shipping(input),
      });
      if (!orderRow) throw new Error('work_order insert returned no row (check RLS select policy)');
      const order = rowToWorkOrder(orderRow);
      if (input.containerNos.length) {
        await db.insert('containers', input.containerNos.map((no) => ({ work_order_id: order.id, container_no: no })));
      }
      const workerToken = randomToken();
      await db.insert('share_links', { work_order_id: order.id, token: workerToken, kind: 'worker' });
      return { order, workerToken };
    },
    async updateWorkOrder(id: string, input) {
      const [row] = await db.update('work_orders', { col: 'id', val: id }, {
        assignee_name: input.assigneeName, assignee_contact: input.assigneeContact, work_date: input.workDate,
        ...shipping(input),
      });
      if (!row) throw new Error('work_order update returned no row');
      return rowToWorkOrder(row);
    },
    async deleteWorkOrder(id: string) {
      const cs = await db.select('containers', { col: 'work_order_id', val: id });
      const rows = (await Promise.all(cs.map((c) => db.select('photos', { col: 'container_id', val: String(c.id) })))).flat();
      const files = rows.flatMap((r) => [r.display_path, r.thumb_path, r.original_path]).filter((x): x is string => typeof x === 'string' && !!x);
      // 作業が残っている間は、写真ファイルを消せない。作業を消してから片づける。失敗しても作業の削除は成立させる。
      await db.delete('work_orders', { col: 'id', val: id });
      if (files.length) try { await supabase.storage.from('captures').remove([...new Set(files)]); } catch { /* best-effort */ }
    },
    async getByWorkerToken(token: string) {
      const links = await db.select('share_links', { col: 'token', val: token });
      const link = links.find((l) => l.kind === 'worker' && l.revoked !== true);
      if (!link) return null;
      const [orderRow] = await db.select('work_orders', { col: 'id', val: String(link.work_order_id) });
      if (!orderRow) return null;
      const order = rowToWorkOrder(orderRow);
      const [tplRow] = await db.select('work_type_templates', { col: 'id', val: order.templateId });
      if (!tplRow) return null;
      const template = parseTemplate(tplRow as unknown as RawTemplateRow);
      const containers = (await db.select('containers', { col: 'work_order_id', val: order.id })).map(rowToContainer);
      return { order, template, containers };
    },
    async getWorkerToken(id: string) {
      const links = await db.select('share_links', { col: 'work_order_id', val: id });
      const link = links.find((l) => l.kind === 'worker' && l.revoked !== true);
      return link ? String(link.token) : null;
    },
    async ensureDriverToken(id) {
      const cur = (await db.select('share_links', { col: 'work_order_id', val: id })).find((l) => driverAlive(l) && (!l.expires_at || Date.parse(String(l.expires_at)) > Date.now() + 7 * 86400000));
      if (cur) return String(cur.token);
      const token = randomToken();
      await db.insert('share_links', { work_order_id: id, token, kind: 'driver', expires_at: new Date(Date.now() + DRIVER_DAYS * 86400000).toISOString() });
      return token;
    },
    async getCheckerToken(id) {
      const l = (await db.select('share_links', { col: 'work_order_id', val: id })).find((x) => x.kind === 'checker');
      return l ? String(l.token) : null;
    },
    async ensureCheckerToken(id) {
      const cur = (await db.select('share_links', { col: 'work_order_id', val: id })).find((x) => x.kind === 'checker');
      if (cur) return String(cur.token);
      const token = randomToken();
      await db.insert('share_links', { work_order_id: id, token, kind: 'checker' });
      return token;
    },
    listChecks: fetchChecks,
    async setDeliveryPlace(id, place) {
      const [row] = await db.update('work_orders', { col: 'id', val: id }, { delivery_place: place });
      if (!row) throw new Error('work_order update returned no row');
    },
    async getDriverOrderId(token) {
      const link = (await db.select('share_links', { col: 'token', val: token })).find(driverAlive);
      return link ? String(link.work_order_id) : null;
    },
    async updateContainer(containerId, input) {
      await db.update('containers', { col: 'id', val: containerId }, {
        ...(input.containerNo ? { container_no: input.containerNo } : {}), seal_no: input.sealNo,
      });
    },
    async saveChecks(containerId, checks) {
      const [row] = await db.select('containers', { col: 'id', val: containerId });
      await db.update('containers', { col: 'id', val: containerId }, { checks: { ...((row?.checks as object) ?? {}), ...checks } });
    },
    async insertPhoto(p: NewPhoto) {
      await db.insert('photos', {
        container_id: p.containerId, slot_key: p.slotKey, display_path: p.displayPath, thumb_path: p.thumbPath,
        file_hash: p.fileHash, byte_size: p.byteSize, captured_at: p.capturedAt, status: 'uploaded',
      });
    },
    async setPhotoSlot(photoId, slotKey) {
      const [row] = await db.update('photos', { col: 'id', val: photoId }, { slot_key: slotKey });
      if (!row) throw new Error('photo update returned no row');
    },
    async listPhotos(containerId: string) {
      return (await db.select('photos', { col: 'container_id', val: containerId })).map(rowToPhoto);
    },
    async listHistory(id) {
      return (await db.select('audit_logs', { col: 'work_order_id', val: id })).map((r) => ({
        at: String(r.created_at), actor: String(r.actor ?? ''), what: String(r.entity_type), action: String(r.action), detail: (r.detail ?? {}) as Record<string, unknown>,
      }));
    },
    async listDeleted() {
      return (await db.select('audit_logs', { col: 'action', val: 'delete' })).filter((r) => r.entity_type === 'work_orders').map((r) => {
        const d = (r.detail ?? {}) as { booking_no?: string | null; customer?: string | null; containers?: string[]; photos?: unknown[] };
        return { at: String(r.created_at), actor: String(r.actor ?? ''), no: deletedNo(d.booking_no, d.containers ?? []), customer: d.customer ?? '', photos: d.photos?.length ?? 0 };
      });
    },
    async getWorkOrderReview(id: string) {
      const [orderRow] = await db.select('work_orders', { col: 'id', val: id });
      if (!orderRow) return null;
      const order = rowToWorkOrder(orderRow);
      // template / customer / containers depend only on the order — fetch in parallel.
      const [tplRows, custRows, containerRows] = await Promise.all([
        db.select('work_type_templates', { col: 'id', val: order.templateId }),
        db.select('customers', { col: 'id', val: order.customerId }),
        db.select('containers', { col: 'work_order_id', val: order.id }),
      ]);
      const template = parseTemplate(tplRows[0] as unknown as RawTemplateRow);
      const customer = custRows[0] ? rowToCustomer(custRows[0]) : null;
      const containers = await Promise.all(containerRows.map(async (cRow) => {
        const container = rowToContainer(cRow);
        const photos = latestPerSlot((await db.select('photos', { col: 'container_id', val: container.id })).map(rowToPhoto));
        return { container, photos };
      }));
      return { order, template, customer, containers } as WorkOrderReview;
    },
    async publish(id: string, manifest: ViewerManifest, opts?: { interim?: boolean }) {
      const links = await db.select('share_links', { col: 'work_order_id', val: id });
      const existing = links.find((l) => l.kind === 'viewer');
      let viewerToken: string;
      if (existing) {
        viewerToken = String(existing.token);
        await db.update('share_links', { col: 'token', val: viewerToken }, { revoked: false });
      } else {
        viewerToken = randomToken();
        await db.insert('share_links', { work_order_id: id, token: viewerToken, kind: 'viewer' });
      }
      await db.insert('publications', { work_order_id: id, viewer_token: viewerToken, photo_manifest: manifest });
      if (opts?.interim) return { viewerToken };
      await db.update('work_orders', { col: 'id', val: id }, { status: 'published' });
      // 発行した時点で撮影用リンクを閉じる。発行を取り消すと、また使えるようになる。
      for (const l of links.filter((x) => x.kind === 'worker')) await db.update('share_links', { col: 'token', val: String(l.token) }, { revoked: true });
      return { viewerToken };
    },
    async revokePublication(id: string) {
      const links = await db.select('share_links', { col: 'work_order_id', val: id });
      const viewer = links.find((l) => l.kind === 'viewer');
      if (viewer) await db.update('share_links', { col: 'token', val: String(viewer.token) }, { revoked: true });
      for (const l of links.filter((x) => x.kind === 'worker')) await db.update('share_links', { col: 'token', val: String(l.token) }, { revoked: false });
      await db.update('work_orders', { col: 'id', val: id }, { status: 'sent' });
    },
    async getViewerToken(id: string) {
      const links = await db.select('share_links', { col: 'work_order_id', val: id });
      const link = links.find((l) => l.kind === 'viewer' && l.revoked !== true);
      return link ? String(link.token) : null;
    },
    async getViewerManifest(token: string) {
      const links = await db.select('share_links', { col: 'token', val: token });
      const link = links.find((l) => l.kind === 'viewer' && l.revoked !== true);
      if (!link) return null;
      const pubs = await db.select('publications', { col: 'work_order_id', val: String(link.work_order_id) });
      if (!pubs.length) return null;
      const latest = pubs.slice().sort((a, b) => String(b.published_at).localeCompare(String(a.published_at)))[0];
      return (latest.photo_manifest ?? null) as ViewerManifest | null;
    },
  };
}
