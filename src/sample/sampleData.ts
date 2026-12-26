import { createInMemoryAdminRepo, type AdminRepo, type NewWorkOrder } from '../admin/repo';
import { FLOWS, STAGE_SHOTS, type Checks, type FlowKey, type StageKey } from '../domain/flows';
import { buildViewerManifest, type ViewerManifest } from '../domain/viewer';
import type { DriverClient } from '../worker/driverClient';
import { createInMemoryWorkerClient, type WorkerClient } from '../worker/workerClient';

/** 案内用の見本。すべて架空で、この画面の中だけにあり、データベースには触れない。 */
const day = (n: number, h = 10) => { const d = new Date(); d.setDate(d.getDate() + n); d.setHours(h, 20, 0, 0); return d; };
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

interface Case { flow: FlowKey; no: string; seal?: string; order: Partial<NewWorkOrder>; days: Partial<Record<StageKey, number>>; checks: Checks; damage?: boolean }
const CASES: Record<'export' | 'import' | 'delivery', Case> = {
  export: {
    flow: 'export_fcl', no: 'CSQU3054383', seal: 'SAMPLE01', days: { arrival: -6, storage: -6, van: -1 }, damage: true,
    order: { bookingNo: 'SAMPLE-BK-0021', vessel: 'SAMPLE STAR 012E', cargoName: '機械部品', cargoQty: 8, cargoUnit: 'PLT', cutDate: ymd(day(1)) },
    checks: {
      'arrival.qty': { v: '8' }, 'arrival.label': { v: 'ok' }, 'arrival.outer': { v: 'ng', kind: 'つぶれ', qty: '1', note: '下段の右角。中身に影響なし' }, 'arrival.pack': { v: 'ok' },
      'arrival.size': { v: '110×110×140 cm を 8' }, 'arrival.weight': { v: '3,360 kg' }, 'storage.place': { v: 'B-1' },
    },
  },
  import: {
    flow: 'import_fcl', no: 'CSQU3054383', seal: 'SAMPLE02', days: { devan: -3, arrival: -3, storage: -3, truck: -1 },
    order: { bookingNo: 'SAMPLE-BL-0107', vessel: 'SAMPLE STAR 011W', cargoName: '雑貨', cargoQty: 240, cargoUnit: 'CT', cutDate: ymd(day(-1)) },
    checks: {
      'devan.seal': { v: 'ok' }, 'devan.inside': { v: 'ok' }, 'arrival.qty': { v: '238' }, 'arrival.label': { v: 'ok' }, 'arrival.outer': { v: 'ok' }, 'arrival.pack': { v: 'ok' },
      'storage.place': { v: 'A-3-2' }, 'truck.qty': { v: '238' }, 'truck.state': { v: 'ok' }, 'truck.no': { v: '見本 100 あ 00-00' }, 'truck.receiver': { v: '見本 太郎' },
    },
  },
  delivery: { flow: 'delivery', no: 'SAMPLE-D-0044', days: { deliver: 0 }, checks: {}, order: { cargoName: '雑貨', cargoQty: 24, cargoUnit: 'CT' } },
};

async function register(repo: AdminRepo, c: Case, filled: boolean) {
  const { order, workerToken } = await repo.createWorkOrder({ customerId: 'cust-mtl', templateId: `tpl-${c.flow}`, containerNos: [filled ? c.no : '番号未定-1'], workDate: ymd(day(filled ? -1 : 0)), assigneeName: '見本 太郎', assigneeContact: '', ...c.order });
  const ctn = (await repo.getByWorkerToken(workerToken))!.containers[0];
  if (filled) {
    await repo.updateContainer(ctn.id, { containerNo: c.no, sealNo: c.seal ?? null });
    await repo.saveChecks(ctn.id, c.checks);
    const add = (slotKey: string, at: Date) => repo.insertPhoto({ containerId: ctn.id, slotKey, displayPath: '', thumbPath: '', fileHash: '', byteSize: 0, capturedAt: at.toISOString() });
    for (const st of FLOWS[c.flow].stages) for (const [i, k] of STAGE_SHOTS[st.key].entries()) await add(k, new Date(day(c.days[st.key] ?? 0).getTime() + i * 240000));
    if (c.damage) await add('damage', new Date(day(c.days.arrival ?? 0).getTime() + 900000));
  }
  return { id: order.id, workerToken };
}

export type SampleKind = keyof typeof CASES;
export async function sampleManifest(kind: SampleKind): Promise<ViewerManifest> {
  const repo = createInMemoryAdminRepo();
  const { id } = await register(repo, CASES[kind], true);
  return buildViewerManifest((await repo.getWorkOrderReview(id))!, {});
}
export const sampleDriverClient = (): DriverClient => ({
  bootstrap: async () => ({ needCmr: false, place: null, bookingNo: null, cargoName: '雑貨', cargoQty: 24, cargoUnit: 'CT', containers: [{ id: 'sample', no: 'SAMPLE-D-0044', cargo: 0, doc: 0, cmr: 0 }] }),
  insertPhoto: async () => {},
});
export function sampleWorkerClient(): WorkerClient {
  const repo = createInMemoryAdminRepo();
  const client = createInMemoryWorkerClient(repo);
  let ready: Promise<string> | null = null;
  return { ...client, bootstrap: async () => client.bootstrap(await (ready ??= register(repo, CASES.export, false).then((r) => r.workerToken))) };
}
