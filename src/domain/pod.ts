import type { Container, Photo } from './types';

/** 配送ドライバーが撮る写真。荷物、サイン済みの受領書、傷・数量違いの3種類。 */
export const POD = { cargo: 'pod_cargo', doc: 'pod_doc', ng: 'pod_ng' } as const;
export const POD_SLOTS: string[] = Object.values(POD);
export const POD_STAGE = '配達・受領';
export const isPod = (k: string | null | undefined): boolean => !!k && POD_SLOTS.includes(k);

export interface PodSummary { cargo: number; doc: number; ng: number; at: string | null; /** すべての貨物に荷物と受領書の写真がある */ complete: boolean }
export function podSummary(containers: Pick<Container, 'id'>[], photos: Photo[]): PodSummary {
  const live = photos.filter((p) => p.status === 'uploaded' && isPod(p.slotKey));
  const n = (k: string) => live.filter((p) => p.slotKey === k).length;
  const has = (id: string, k: string) => live.some((p) => p.containerId === id && p.slotKey === k);
  return {
    cargo: n(POD.cargo), doc: n(POD.doc), ng: n(POD.ng),
    at: live.filter((p) => p.slotKey === POD.doc && p.capturedAt).map((p) => p.capturedAt as string).sort().pop() ?? null,
    complete: containers.length > 0 && containers.every((c) => has(c.id, POD.cargo) && has(c.id, POD.doc)),
  };
}
