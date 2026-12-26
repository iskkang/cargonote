import type { Container, Customer, Photo, WorkOrder, WorkTypeTemplate } from '../domain/types';
import { FLOWS, STAGE_SHOTS, progressOf, flowOf, type Checks, type Flow, type Progress } from '../domain/flows';
import { isPendingNo, kindOf, type WorkKind } from '../domain/workKind';
import { randomToken } from './token';
import type { WorkOrderReview } from '../domain/review';
import { podSummary, POD, type PodSummary } from '../domain/pod';
import { latestPerSlot, DAMAGE_SLOT, FREE_SLOT } from '../domain/review';
import type { ViewerManifest } from '../domain/viewer';

export interface NewWorkOrder {
  customerId: string; templateId: string; containerNos: string[];
  workDate: string | null; assigneeName: string; assigneeContact: string; assigneeEmail?: string | null;
  plannedContainerType?: string | null; plannedContainerCount?: number | null;
  bookingNo?: string | null; vessel?: string | null; cutDate?: string | null;
  cargoName?: string | null; cargoQty?: number | null; cargoUnit?: string | null;
}
export interface NewPhoto {
  containerId: string; slotKey: string; displayPath: string; thumbPath: string;
  fileHash: string; byteSize: number; capturedAt: string;
}
export interface NewCustomer {
  name: string; contactName: string | null; phone: string | null; email: string | null;
}
export interface WorkOrderEdit {
  assigneeName: string; assigneeContact: string; workDate: string | null;
  bookingNo?: string | null; vessel?: string | null; cutDate?: string | null;
  cargoName?: string | null; cargoQty?: number | null; cargoUnit?: string | null;
}
export interface WorkOrderSummary {
  order: WorkOrder; customerName: string; route: string | null; kind: WorkKind; flow: Flow; progress: Progress;
  containerNo: string; requiredCount: number; capturedCount: number; damageCount: number; freeCount: number;
  pod: PodSummary; driverLink: boolean;
  /** レポートを一度でも送った作業。発行を取り消しても、削除はできない。 */
  issued: boolean;
  check?: CheckSummary;
}
/** 乙仲の確認の枚数。写真そのものは事務所に届かない。 */
export interface CheckSummary { orderId: string; opened: boolean; pending: number; sent: number; excluded: number; excludedDamage: number; reasons: { reason: string; n: number }[] }
/** DB が自動で残した変更の記録。actor はメールアドレス、現場のリンクからなら link。 */
export interface HistoryItem { at: string; actor: string; what: string; action: string; detail: Record<string, unknown> }
/** 削除した作業の控え。 */
export interface DeletedJob { at: string; actor: string; no: string; customer: string; photos: number }
/** login はログインに使うメールアドレス。ID のアカウントは toDisplayId で ID にして見せる。 */
export interface Member { login: string; joinedAt: string }
export interface AdminRepo {
  listMembers(): Promise<Member[]>;
  /** 登録リンクの番号を発行する。1人だけ、7日間使える。 */
  createInvite(): Promise<string>;
  listDeleted(): Promise<DeletedJob[]>;
  listHistory(orderId: string): Promise<HistoryItem[]>;
  /** ログイン中の会社名。どの会社にも所属していなければ null、分からないとき(見本や通信エラー)は undefined。 */
  getCompanyName(): Promise<string | null | undefined>;
  listCustomers(): Promise<Customer[]>;
  createCustomer(input: NewCustomer): Promise<Customer>;
  updateCustomer(id: string, input: NewCustomer): Promise<Customer>;
  deleteCustomer(id: string): Promise<void>;
  listTemplates(): Promise<WorkTypeTemplate[]>;
  listWorkOrders(): Promise<WorkOrder[]>;
  listWorkOrderSummaries(): Promise<WorkOrderSummary[]>;
  createWorkOrder(input: NewWorkOrder): Promise<{ order: WorkOrder; workerToken: string }>;
  updateWorkOrder(id: string, input: WorkOrderEdit): Promise<WorkOrder>;
  deleteWorkOrder(id: string): Promise<void>;
  getByWorkerToken(token: string): Promise<{ order: WorkOrder; template: WorkTypeTemplate; containers: Container[] } | null>;
  getWorkerToken(id: string): Promise<string | null>;
  /** 配送ドライバー用リンク。有効なものがあれば同じものを返し、なければ発行する。 */
  ensureDriverToken(id: string): Promise<string>;
  /** 乙仲の確認用リンク。付けていなければ null。 */
  getCheckerToken(id: string): Promise<string | null>;
  ensureCheckerToken(id: string): Promise<string>;
  listChecks(): Promise<CheckSummary[]>;
  setDeliveryPlace(id: string, place: string | null): Promise<void>;
  getDriverOrderId(token: string): Promise<string | null>;
  updateContainer(containerId: string, input: { containerNo: string; sealNo: string | null }): Promise<void>;
  saveChecks(containerId: string, checks: Checks): Promise<void>;
  insertPhoto(p: NewPhoto): Promise<void>;
  setPhotoSlot(photoId: string, slotKey: string): Promise<void>;
  listPhotos(containerId: string): Promise<Photo[]>;
  getWorkOrderReview(id: string): Promise<WorkOrderReview | null>;
  /** interim: 作業を続けたまま写真だけを見せる。状態も撮影リンクも変えない。 */
  publish(id: string, manifest: ViewerManifest, opts?: { interim?: boolean }): Promise<{ viewerToken: string }>;
  revokePublication(id: string): Promise<void>;
  getViewerToken(id: string): Promise<string | null>;
  getViewerManifest(token: string): Promise<ViewerManifest | null>;
}

/** 削除した作業の呼び名。貨物の番号が未定なら、予約番号や管理番号を使う。 */
export function deletedNo(bookingNo: string | null | undefined, nos: string[]): string {
  const known = nos.filter((n) => !isPendingNo(n));
  return known.join('、') || bookingNo || '番号なし';
}

function tpl(id: string, route: string, carrier: string, minCount: number): WorkTypeTemplate {
  return { id, name: `コンテナ・バンニング — ${route}`, carrier, route, anchorType: 'container_no', minCount, warningText: null, rules: {}, requiredPhotos: [] };
}

export function createInMemoryAdminRepo(): AdminRepo {
  const customers: Customer[] = [
    { id: 'cust-mtl', name: 'サンプル商事', contactName: null, phone: null, email: 'shipper@example.com', contact: 'shipper@example.com', notes: null },
    { id: 'cust-cn', name: '青島パートナー', contactName: null, phone: null, email: 'qd@example.com', contact: 'qd@example.com', notes: null },
  ];
  let cseq = 0;
  const templates: WorkTypeTemplate[] = [
    tpl('tpl-tsr', 'TSR', 'FESCO', 8),
    {
      ...tpl('tpl-tcr', 'TCR', '中国税関', 8),
      warningText: '返送注意: TCR の返送規定により書類の確認が必須です',
      requiredPhotos: [
        { key: 'empty', label: '空コンテナ', instruction: 'コンテナ番号が見えるように撮影', required: true },
        { key: 'seal', label: 'シール番号', instruction: 'シール番号が読み取れるように', required: true },
        { key: 'csc', label: 'CSC プレート', instruction: 'CSC の例外を確認', required: true },
      ],
    },
    ...(['export_air', 'export_fcl', 'export_lcl', 'import_fcl', 'import_lcl', 'storage', 'delivery'] as const).map((k): WorkTypeTemplate => ({
      ...tpl(`tpl-${k}`, FLOWS[k].label, '', 0), name: FLOWS[k].label, carrier: null,
      anchorType: k.endsWith('fcl') ? 'container_no' : 'control_no', rules: { flow: k },
      requiredPhotos: FLOWS[k].stages.flatMap((st) => STAGE_SHOTS[st.key]).map((key) => ({ key, label: key, instruction: '', required: true })),
    })),
  ];
  const orders: WorkOrder[] = [
    { id: 'wo-1', customerId: 'cust-mtl', templateId: 'tpl-tsr', workDate: '2026-07-01', status: 'submitted', assigneeName: '山田', assigneeContact: '010-1111', assigneeEmail: null, shipperLabel: null, plannedContainerType: null, plannedContainerCount: null },
    { id: 'wo-2', customerId: 'cust-cn', templateId: 'tpl-tcr', workDate: '2026-07-02', status: 'sent', assigneeName: '佐藤', assigneeContact: '010-2222', assigneeEmail: null, shipperLabel: null, plannedContainerType: null, plannedContainerCount: null },
  ];
  const containers: Container[] = [
    { id: 'ctn-1', workOrderId: 'wo-2', containerNo: 'FBLU4204812', sealNo: null, workerMemo: null },
  ];
  const tokens = new Map<string, string>([['demotoken123', 'wo-2']]);
  let seq = orders.length;
  const photos: Photo[] = [];
  let pseq = 0;
  const viewerTokens = new Map<string, string>();
  const driverTokens = new Map<string, string>();
  const checkerTokens = new Map<string, string>();
  const revokedTokens = new Set<string>();
  const deleted: DeletedJob[] = [];
  const publications: { workOrderId: string; viewerToken: string; manifest: ViewerManifest }[] = [];
  return {
    async listHistory() { return []; },
    async listDeleted() { return [...deleted]; },
    async getCompanyName() { return undefined; },
    async listMembers() { return [{ login: 'sample@id.mtlship.com', joinedAt: '2026-12-25T00:00:00Z' }]; },
    async createInvite() { return 'sample'; },
    async listCustomers() { return [...customers]; },
    async createCustomer(input) {
      const c: Customer = { id: `cust-new-${++cseq}`, name: input.name, contactName: input.contactName, phone: input.phone, email: input.email, contact: null, notes: null };
      customers.push(c);
      return c;
    },
    async updateCustomer(id, input) {
      const c = customers.find((x) => x.id === id);
      if (!c) throw new Error('customer not found');
      c.name = input.name; c.contactName = input.contactName; c.phone = input.phone; c.email = input.email;
      return c;
    },
    async deleteCustomer(id) {
      if (orders.some((o) => o.customerId === id)) throw new Error('customer has work orders');
      const i = customers.findIndex((x) => x.id === id);
      if (i >= 0) customers.splice(i, 1);
    },
    async listTemplates() { return [...templates]; },
    async listWorkOrders() { return [...orders]; },
    async listWorkOrderSummaries() {
      return orders.map((o) => {
        const tpl = templates.find((t) => t.id === o.templateId);
        const reqKeys = new Set(tpl ? tpl.requiredPhotos.filter((s) => s.required).map((s) => s.key) : []);
        const cs = containers.filter((c) => c.workOrderId === o.id);
        const required = (reqKeys.size || (tpl?.minCount ?? 0)) * Math.max(cs.length, 1);
        const cids = new Set(cs.map((c) => c.id));
        const mine = photos.filter((p) => cids.has(p.containerId) && p.status === 'uploaded' && p.slotKey);
        const captured = new Set(mine.filter((p) => reqKeys.has(p.slotKey as string)).map((p) => `${p.containerId}:${p.slotKey}`));
        const damageCount = mine.filter((p) => p.slotKey === DAMAGE_SLOT || p.slotKey === POD.ng).length;
        const containerNo = cs.length ? cs[0].containerNo + (cs.length > 1 ? ` ほか${cs.length - 1}件` : '') : '—';
        return { order: o, customerName: customers.find((c) => c.id === o.customerId)?.name ?? o.customerId, route: tpl?.route ?? null, kind: kindOf(tpl), flow: flowOf(tpl), progress: progressOf(tpl, o, cs, mine), containerNo, requiredCount: required, capturedCount: captured.size, damageCount, freeCount: mine.filter((p) => p.slotKey === FREE_SLOT).length, pod: podSummary(cs, mine), driverLink: [...driverTokens.values()].includes(o.id), issued: viewerTokens.has(o.id) };
      });
    },
    async getByWorkerToken(token) {
      const orderId = tokens.get(token);
      const order = orders.find((o) => o.id === orderId);
      if (!order || order.status === 'published') return null;
      const template = templates.find((t) => t.id === order.templateId)!;
      return { order, template, containers: containers.filter((c) => c.workOrderId === order.id) };
    },
    async createWorkOrder(input) {
      const order: WorkOrder = {
        id: `wo-${++seq}`, customerId: input.customerId, templateId: input.templateId,
        workDate: input.workDate, status: 'sent', assigneeName: input.assigneeName,
        assigneeContact: input.assigneeContact, assigneeEmail: input.assigneeEmail ?? null, shipperLabel: null,
        plannedContainerType: input.plannedContainerType ?? null, plannedContainerCount: input.plannedContainerCount ?? null,
        bookingNo: input.bookingNo ?? null, vessel: input.vessel ?? null, cutDate: input.cutDate ?? null,
        cargoName: input.cargoName ?? null, cargoQty: input.cargoQty ?? null, cargoUnit: input.cargoUnit ?? null,
      };
      orders.push(order);
      input.containerNos.forEach((no, i) =>
        containers.push({ id: `ctn-${order.id}-${i}`, workOrderId: order.id, containerNo: no, sealNo: null, workerMemo: null }));
      const workerToken = randomToken();
      tokens.set(workerToken, order.id);
      return { order, workerToken };
    },
    async updateWorkOrder(id, input) {
      const order = orders.find((o) => o.id === id);
      if (!order) throw new Error('work order not found');
      order.assigneeName = input.assigneeName;
      order.assigneeContact = input.assigneeContact;
      order.workDate = input.workDate;
      if (input.bookingNo !== undefined) order.bookingNo = input.bookingNo;
      if (input.vessel !== undefined) order.vessel = input.vessel;
      if (input.cutDate !== undefined) order.cutDate = input.cutDate;
      if (input.cargoName !== undefined) order.cargoName = input.cargoName;
      if (input.cargoQty !== undefined) order.cargoQty = input.cargoQty;
      if (input.cargoUnit !== undefined) order.cargoUnit = input.cargoUnit;
      return order;
    },
    async deleteWorkOrder(id) {
      if (viewerTokens.has(id)) throw new Error('sent job is locked');
      const oi = orders.findIndex((o) => o.id === id);
      const nos = containers.filter((c) => c.workOrderId === id);
      const containerIds = nos.map((c) => c.id);
      if (oi >= 0) {
        const [o] = orders.splice(oi, 1);
        deleted.push({ at: new Date().toISOString(), actor: 'system', no: deletedNo(o.bookingNo, nos.map((c) => c.containerNo)), customer: customers.find((c) => c.id === o.customerId)?.name ?? '', photos: photos.filter((p) => containerIds.includes(p.containerId)).length });
      }
      for (let i = containers.length - 1; i >= 0; i--) if (containers[i].workOrderId === id) containers.splice(i, 1);
      for (let i = photos.length - 1; i >= 0; i--) if (containerIds.includes(photos[i].containerId)) photos.splice(i, 1);
      for (const [tok, woId] of [...tokens]) if (woId === id) tokens.delete(tok);
    },
    async getWorkerToken(id) { return [...tokens].find(([, wo]) => wo === id)?.[0] ?? null; },
    async ensureDriverToken(id) {
      const cur = [...driverTokens].find(([, wo]) => wo === id)?.[0];
      if (cur) return cur;
      const token = randomToken();
      driverTokens.set(token, id);
      return token;
    },
    async getCheckerToken(id) { return checkerTokens.get(id) ?? null; },
    async ensureCheckerToken(id) { if (!checkerTokens.has(id)) checkerTokens.set(id, randomToken()); return checkerTokens.get(id)!; },
    async listChecks() { return [...checkerTokens.keys()].map((orderId) => ({ orderId, opened: false, pending: 0, sent: 0, excluded: 0, excludedDamage: 0, reasons: [] })); },
    async setDeliveryPlace(id, place) { const o = orders.find((x) => x.id === id); if (o) o.deliveryPlace = place; },
    async getDriverOrderId(token) { return driverTokens.get(token) ?? null; },
    async updateContainer(containerId, input) {
      const c = containers.find((x) => x.id === containerId);
      if (!c) throw new Error('container not found');
      if (input.containerNo) c.containerNo = input.containerNo;
      c.sealNo = input.sealNo;
    },
    async saveChecks(containerId, checks) {
      const c = containers.find((x) => x.id === containerId);
      if (!c) throw new Error('container not found');
      c.checks = { ...c.checks, ...checks };
    },
    async insertPhoto(p) {
      photos.push({
        id: `photo-${++pseq}`, containerId: p.containerId, slotKey: p.slotKey,
        originalPath: null, displayPath: p.displayPath, thumbPath: p.thumbPath,
        fileHash: p.fileHash, byteSize: p.byteSize, capturedAt: p.capturedAt,
        gpsLat: null, gpsLng: null, status: 'uploaded',
      });
    },
    async setPhotoSlot(photoId, slotKey) {
      const p = photos.find((x) => x.id === photoId);
      if (!p) throw new Error('photo not found');
      p.slotKey = slotKey;
    },
    async listPhotos(containerId) {
      return photos.filter((p) => p.containerId === containerId);
    },
    async getWorkOrderReview(id) {
      const order = orders.find((o) => o.id === id);
      if (!order) return null;
      const template = templates.find((t) => t.id === order.templateId)!;
      const customer = customers.find((c) => c.id === order.customerId) ?? null;
      const cs = containers.filter((c) => c.workOrderId === id).map((container) => ({
        container,
        photos: latestPerSlot(photos.filter((p) => p.containerId === container.id)),
      }));
      return { order, template, customer, containers: cs };
    },
    async publish(id, manifest, opts) {
      const order = orders.find((o) => o.id === id);
      if (!order) throw new Error('work order not found');
      if (!opts?.interim) order.status = 'published';
      const viewerToken = viewerTokens.get(id) ?? randomToken();
      viewerTokens.set(id, viewerToken);
      revokedTokens.delete(viewerToken);
      publications.push({ workOrderId: id, viewerToken, manifest });
      return { viewerToken };
    },
    async revokePublication(id) {
      const order = orders.find((o) => o.id === id);
      if (!order) return;
      const tok = viewerTokens.get(id);
      if (tok) revokedTokens.add(tok);
      order.status = 'sent';
    },
    async getViewerToken(id) {
      const tok = viewerTokens.get(id);
      return tok && !revokedTokens.has(tok) ? tok : null;
    },
    async getViewerManifest(token) {
      if (revokedTokens.has(token)) return null;
      const pub = [...publications].reverse().find((p) => p.viewerToken === token);
      return pub ? pub.manifest : null;
    },
  };
}
