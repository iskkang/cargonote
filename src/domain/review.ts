import { POD_SLOTS } from './pod';
import type { Container, Customer, Photo, WorkOrder, WorkTypeTemplate } from './types';

export interface ContainerReview { container: Container; photos: Photo[] }
export interface WorkOrderReview { order: WorkOrder; template: WorkTypeTemplate; customer: Customer | null; containers: ContainerReview[] }

// Special slot key for damage/extra photos: the worker may send several, so they are
// NOT collapsed to one-per-slot (unlike required slots).
export const DAMAGE_SLOT = 'damage';
/** 「撮るだけ」で届いた写真。撮影箇所は決まっておらず、事務所が必要に応じて振り分ける。 */
export const FREE_SLOT = 'free';
/** 事務所がレポートに載せないと決めた写真。消さずに残し、あとから戻せる。 */
export const UNUSED_SLOT = 'unused';
const KEEP_ALL = [DAMAGE_SLOT, FREE_SLOT, UNUSED_SLOT, ...POD_SLOTS];

// One photo per required slot: the latest by capturedAt (ISO string → lexicographic = chronological).
// Damage photos (slotKey === 'damage') are all kept. Photos with no slotKey, or soft-deleted, are dropped.
export function latestPerSlot(photos: Photo[]): Photo[] {
  const best = new Map<string, Photo>();
  const many: Photo[] = [];
  for (const p of photos) {
    if (!p.slotKey || p.status === 'soft_deleted') continue;
    if (KEEP_ALL.includes(p.slotKey)) { many.push(p); continue; }
    const cur = best.get(p.slotKey);
    if (!cur || (p.capturedAt ?? '') > (cur.capturedAt ?? '')) best.set(p.slotKey, p);
  }
  many.sort((a, b) => (a.capturedAt ?? '').localeCompare(b.capturedAt ?? ''));
  return [...best.values(), ...many];
}
