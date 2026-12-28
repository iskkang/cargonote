import { daysUntil } from './cut';
import type { Container, Photo, WorkOrder } from './types';

/** 配送ドライバーが撮る写真。荷物、サイン済みの受領書(POD)、サイン済みの CMR、傷・数量違い。 */
export const POD = { cargo: 'pod_cargo', doc: 'pod_doc', cmr: 'pod_cmr', ng: 'pod_ng' } as const;
export const POD_SLOTS: string[] = Object.values(POD);
export const POD_STAGE = '配達・受領';
export const isPod = (k: string | null | undefined): boolean => !!k && POD_SLOTS.includes(k);

export type DocKey = 'doc' | 'cmr';
export const DOC_NAME: Record<DocKey, string> = { doc: '受領書(POD)', cmr: 'CMR' };

export interface PodSummary {
  cargo: number; doc: number; cmr: number; ng: number; at: string | null;
  /** まだそろっていない書類。貨物が複数なら、1つでも欠けていれば入る */ missing: DocKey[];
  /** 届いたが、事務所がまだ中身を確認していない書類 */ unchecked: DocKey[];
  /** すべての貨物に荷物の写真と、確認の済んだ書類がある */ complete: boolean;
}
export function podSummary(containers: Pick<Container, 'id'>[], photos: Photo[], needCmr = false): PodSummary {
  const live = photos.filter((p) => p.status === 'uploaded' && isPod(p.slotKey));
  const n = (k: string) => live.filter((p) => p.slotKey === k).length;
  const all = (k: string) => containers.length > 0 && containers.every((c) => live.some((p) => p.containerId === c.id && p.slotKey === k));
  const needed = (needCmr ? ['doc', 'cmr'] as const : ['doc'] as const);
  const missing = needed.filter((k) => !all(POD[k]));
  // 貨物ごとに、確認の済んだ写真が1枚あればよい。
  const unchecked = needed.filter((k) => containers.some((c) => {
    const ps = live.filter((p) => p.containerId === c.id && p.slotKey === POD[k]);
    return ps.length > 0 && ps.every((p) => p.confirmed === false);
  }));
  return {
    cargo: n(POD.cargo), doc: n(POD.doc), cmr: n(POD.cmr), ng: n(POD.ng),
    at: live.filter((p) => (p.slotKey === POD.doc || p.slotKey === POD.cmr) && p.capturedAt).map((p) => p.capturedAt as string).sort().pop() ?? null,
    missing: [...missing], unchecked: [...unchecked], complete: !missing.length && !unchecked.length && all(POD.cargo),
  };
}

/** 書類の期限を何日過ぎたか。そろっている、期限が無い、まだ期限内なら 0。 */
export function daysLate(order: Pick<WorkOrder, 'docsDue'>, pod: Pick<PodSummary, 'missing'>, now = new Date()): number {
  return order.docsDue && pod.missing.length ? Math.max(0, -daysUntil(order.docsDue, now)) : 0;
}
