import { POD_STAGE } from './pod';
import type { Container, Photo, RequiredPhotoSlot, WorkOrder, WorkTypeTemplate } from './types';

/**
 * 倉庫を通る貨物の流れ。1つの作業(1リンク)が、入荷から出荷までの工程を順に持つ。
 * 工程ごとに「写真」と「検品項目」があり、日をまたいで別の人が続きを行える。
 */
export type FlowKey = 'export_air' | 'export_fcl' | 'export_lcl' | 'import_fcl' | 'import_lcl' | 'storage' | 'vanning' | 'delivery';
export type FlowGroup = 'export' | 'import' | 'storage' | 'delivery';
export type StageKey = 'devan' | 'arrival' | 'storage' | 'van' | 'truck' | 'deliver';

export interface CheckItem { key: string; label: string; type: 'judge' | 'qty' | 'text'; hint?: string; /** 異常のときに選ぶ種類 */ kinds?: string[]; /** 空欄でも工程は完了になる */ optional?: boolean }
export interface Stage { key: StageKey; label: string; checks: CheckItem[] }
export interface Flow {
  key: FlowKey; label: string; group: FlowGroup; stages: Stage[];
  deadline: string; reference: string; carrier: string | null;
}

const DAMAGE = ['つぶれ', '破れ・穴', '水ぬれ', '汚れ', 'その他'];
const ARRIVAL: CheckItem[] = [
  { key: 'arrival.qty', label: '実際の個数', type: 'qty' },
  { key: 'arrival.label', label: 'ラベル・ケースマーク', type: 'judge', hint: '送り状や指示書と合っているか、取扱注意・危険品などの表示があるか', kinds: ['貼付なし', '内容違い', '読めない', 'その他'] },
  { key: 'arrival.outer', label: '外装の状態', type: 'judge', hint: 'つぶれ・破れ・水ぬれ・汚れがないか', kinds: DAMAGE },
  { key: 'arrival.pack', label: '包装の状態', type: 'judge', hint: 'ラップ・バンド・パレット・木箱に緩みや割れがないか', kinds: ['緩み', '割れ・折れ', '荷崩れ', 'その他'] },
  { key: 'arrival.size', label: '寸法', type: 'text', hint: '例: 110×110×150 cm を 3、80×60×70 cm を 2', optional: true },
  { key: 'arrival.weight', label: '重量', type: 'text', hint: '例: 420 kg', optional: true },
];
const STORAGE: CheckItem[] = [{ key: 'storage.place', label: '置き場', type: 'text', hint: '例: A-3-2' }];
const TRUCK: CheckItem[] = [
  { key: 'truck.qty', label: '積み込んだ個数', type: 'qty' },
  { key: 'truck.state', label: '積込時の外装の状態', type: 'judge', hint: '入荷時から変わりがないか', kinds: DAMAGE },
  { key: 'truck.no', label: '車両番号', type: 'text', hint: '例: 品川 100 あ 12-34' },
  { key: 'truck.receiver', label: '引き渡した相手', type: 'text', hint: '運転手または受取人の氏名', optional: true },
];
const DEVAN: CheckItem[] = [
  { key: 'devan.seal', label: '到着時のシール', type: 'judge', hint: '番号が書類と合い、切れた跡がないか', kinds: ['番号違い', '切断・破損', 'シールなし', 'その他'] },
  { key: 'devan.inside', label: '庫内の状態', type: 'judge', hint: '荷崩れ・水ぬれ・異臭がないか', kinds: ['荷崩れ', '水ぬれ', '異臭', '穴・破損', 'その他'] },
];
const arrival = (label = '入荷検品'): Stage => ({ key: 'arrival', label, checks: ARRIVAL });
const storage: Stage = { key: 'storage', label: '保管', checks: STORAGE };
const truck = (label: string): Stage => ({ key: 'truck', label, checks: TRUCK });

export const FLOWS: Record<FlowKey, Flow> = {
  export_air: { key: 'export_air', label: '輸出・航空', group: 'export', stages: [arrival(), storage, truck('空港へ搬出')], deadline: '搬入期限', reference: 'AWB No.', carrier: '便名' },
  export_fcl: { key: 'export_fcl', label: '輸出・海上 FCL', group: 'export', stages: [arrival(), storage, { key: 'van', label: 'バンニング', checks: [] }], deadline: 'CY CUT', reference: 'Booking No.', carrier: '本船・次航' },
  export_lcl: { key: 'export_lcl', label: '輸出・海上 LCL', group: 'export', stages: [arrival(), storage, truck('CFS へ搬出')], deadline: 'CFS CUT', reference: 'Booking No.', carrier: '本船・次航' },
  import_fcl: { key: 'import_fcl', label: '輸入・海上 FCL', group: 'import', stages: [{ key: 'devan', label: 'デバンニング', checks: DEVAN }, arrival('貨物の検品'), storage, truck('配送車へ積込')], deadline: '配送予定日', reference: 'B/L No.', carrier: '本船・次航' },
  import_lcl: { key: 'import_lcl', label: '輸入・LCL、航空', group: 'import', stages: [arrival(), storage, truck('配送車へ積込')], deadline: '配送予定日', reference: 'B/L・AWB No.', carrier: '本船・便名' },
  storage: { key: 'storage', label: '保管のみ', group: 'storage', stages: [arrival(), storage, truck('出庫')], deadline: '出庫予定日', reference: '注文番号', carrier: null },
  vanning: { key: 'vanning', label: 'バンニングのみ', group: 'export', stages: [{ key: 'van', label: 'バンニング', checks: [] }], deadline: 'CY CUT', reference: 'Booking No.', carrier: '本船・次航' },
  delivery: { key: 'delivery', label: '配送のみ', group: 'delivery', stages: [{ key: 'deliver', label: POD_STAGE, checks: [] }], deadline: '配送予定日', reference: '注文番号', carrier: null },
};
export const FLOW_ORDER = Object.keys(FLOWS) as FlowKey[];
export const GROUP_LABEL: Record<FlowGroup, string> = { export: '輸出', import: '輸入', storage: '保管のみ', delivery: '配送のみ' };

export function flowOf(t: Pick<WorkTypeTemplate, 'anchorType' | 'rules'> | undefined): Flow {
  const k = t?.rules?.flow as FlowKey | undefined;
  if (k && FLOWS[k]) return FLOWS[k];
  return !t || t.anchorType === 'container_no' ? FLOWS.vanning : FLOWS.storage;
}

const SLOT_STAGE: Record<string, StageKey> = {
  dv_closed: 'devan', dv_seal: 'devan', dv_open: 'devan', dv_empty: 'devan',
  wh_arrival: 'arrival', wh_quantity: 'arrival', wh_label: 'arrival',
  wh_stored: 'storage', wh_out: 'truck', wh_loaded: 'truck',
  pod_cargo: 'deliver', pod_doc: 'deliver', pod_cmr: 'deliver', pod_ng: 'deliver',
};
export const slotStage = (key: string): StageKey => SLOT_STAGE[key] ?? 'van';
export const STAGE_SHOTS: Record<StageKey, string[]> = {
  devan: ['dv_closed', 'dv_seal', 'dv_open', 'dv_empty'],
  arrival: ['wh_arrival', 'wh_quantity', 'wh_label'], storage: ['wh_stored'], truck: ['wh_out', 'wh_loaded'],
  deliver: ['pod_cargo', 'pod_doc'],
  van: ['empty', 'half', 'full', 'shoring', 'one_door', 'sealed', 'seal', 'csc'],
};
export const slotsOf = (stage: Stage, slots: RequiredPhotoSlot[]) => slots.filter((s) => slotStage(s.key) === stage.key);

/** 検品項目の値。judge は 'ok' | 'ng'。 */
export interface CheckValue { v: string; note?: string; kind?: string; qty?: string }
export const requiredChecks = (st: Stage) => st.checks.filter((c) => !c.optional);
export type Checks = Record<string, CheckValue>;

export const qtyDiff = (got: number, plan: number) => (got < plan ? `${plan - got} 不足` : `${got - plan} 過剰`);
const ngText = (x: CheckValue) => {
  const d = [x.kind, x.qty ? `${x.qty}個` : '', x.note].filter(Boolean).join('、');
  return `異常あり${d ? `:${d}` : ''}`;
};
export interface CheckResult { stage: string; label: string; value: string; ng: boolean }
/** 表示用に並べる。個数は予定と違えば異常として扱う(貨物が1口のときだけ比べる)。 */
export function checkResults(flow: Flow, checks: Checks | undefined, expectedQty: number | null): CheckResult[] {
  return flow.stages.flatMap((st) => st.checks.flatMap((c) => {
    const x = checks?.[c.key];
    if (!x?.v) return [];
    if (c.type === 'judge') return [{ stage: st.label, label: c.label, ng: x.v === 'ng', value: x.v === 'ng' ? ngText(x) : '問題なし' }];
    const diff = c.type === 'qty' && expectedQty != null && Number(x.v) !== expectedQty;
    return [{ stage: st.label, label: c.label, ng: diff, value: diff ? `${x.v}(予定 ${expectedQty}、${qtyDiff(Number(x.v), expectedQty as number)})` : x.v }];
  }));
}

export interface StageProgress { key: StageKey; label: string; done: boolean; started: boolean; photos: number; photosTotal: number }
export interface Progress { stages: StageProgress[]; current: StageProgress | null; ngCount: number; arrivedAt: string | null; inStock: boolean; place: string | null }

/** 作業全体の進み具合。写真と検品項目の両方がそろって、その工程は完了になる。 */
export function progressOf(template: WorkTypeTemplate | undefined, order: WorkOrder, containers: Container[], photos: Photo[]): Progress {
  const flow = flowOf(template);
  const slots = template?.requiredPhotos.filter((s) => s.required) ?? [];
  const live = photos.filter((p) => p.status === 'uploaded' && p.slotKey);
  const stages = flow.stages.map((st): StageProgress => {
    const ss: { key: string }[] = slotsOf(st, slots);
    if (st.key === 'deliver' && order.needCmr) ss.push({ key: 'pod_cmr' });
    const got = containers.reduce((n, c) => n + ss.filter((s) => live.some((p) => p.containerId === c.id && p.slotKey === s.key)).length, 0);
    const need = ss.length * Math.max(containers.length, 1);
    const filled = containers.reduce((n, c) => n + requiredChecks(st).filter((k) => c.checks?.[k.key]?.v).length, 0);
    const needChecks = requiredChecks(st).length * Math.max(containers.length, 1);
    return { key: st.key, label: st.label, photos: got, photosTotal: need, started: got > 0 || filled > 0, done: need + needChecks > 0 && got >= need && filled >= needChecks };
  });
  const expected = containers.length === 1 ? order.cargoQty ?? null : null;
  const ngCount = containers.reduce((n, c) => n + checkResults(flow, c.checks, expected).filter((r) => r.ng).length, 0);
  const arrivedAt = live.filter((p) => slotStage(p.slotKey as string) === 'arrival' && p.slotKey !== 'damage' && p.capturedAt).map((p) => p.capturedAt as string).sort()[0] ?? null;
  const has = (k: StageKey) => stages.find((s) => s.key === k);
  const last = stages[stages.length - 1];
  return {
    stages, current: stages.find((s) => !s.done) ?? null, ngCount, arrivedAt,
    inStock: !!has('storage') && !!has('arrival')?.done && !last.done && order.status !== 'published',
    place: containers.map((c) => c.checks?.['storage.place']?.v).filter(Boolean).join('、') || null,
  };
}
