import { FREE_SLOT, UNUSED_SLOT, type WorkOrderReview } from './review';
import { checkResults, flowOf, slotStage, type CheckResult } from './flows';
import { POD_SLOTS, POD_STAGE, isPod } from './pod';
import { kindOf, type WorkKind } from './workKind';
import { slotLabel } from './slotText';

export interface ViewerPhoto { slotKey: string | null; label: string; thumbUrl: string; displayUrl: string; hash?: string | null; capturedAt?: string | null; stage?: string }
export interface ViewerContainer { containerNo: string; sealNo?: string | null; checks?: CheckResult[]; photos: ViewerPhoto[] }
export interface ViewerManifest { route: string | null; customer: string | null; date: string | null; bookingNo?: string | null; vessel?: string | null; kind?: WorkKind; flowLabel?: string; referenceLabel?: string; carrierLabel?: string | null; cargo?: string | null; containers: ViewerContainer[] }

export const cargoText = (o: { cargoName?: string | null; cargoQty?: number | null; cargoUnit?: string | null }): string | null =>
  [o.cargoName, o.cargoQty != null ? `${o.cargoQty}${o.cargoUnit ? ` ${o.cargoUnit}` : ''}` : null].filter(Boolean).join(' / ') || null;

const dayLabel = (iso: string) => { const d = new Date(iso); return `${d.getMonth() + 1}/${d.getDate()}`; };

export function buildViewerManifest(review: WorkOrderReview, urls: Record<string, string>): ViewerManifest {
  const flow = flowOf(review.template);
  const expected = review.containers.length === 1 ? review.order.cargoQty ?? null : null;
  const order = (k: string | null) => { const i = flow.stages.findIndex((s) => s.key === slotStage(k ?? '')); return k === 'damage' ? 99 : isPod(k) ? 98 + POD_SLOTS.indexOf(k!) / 10 : k === FREE_SLOT ? 97 : i < 0 ? 97.5 : i; };
  return {
    route: review.template.route,
    customer: review.customer?.name ?? null,
    date: review.order.workDate ?? null,
    bookingNo: review.order.bookingNo ?? null,
    vessel: review.order.vessel ?? null,
    kind: kindOf(review.template),
    flowLabel: flow.label, referenceLabel: flow.reference, carrierLabel: flow.carrier,
    cargo: cargoText(review.order),
    containers: review.containers.map((c) => ({
      containerNo: c.container.containerNo,
      sealNo: c.container.sealNo,
      checks: checkResults(flow, c.container.checks, expected),
      photos: c.photos.filter((p) => p.slotKey !== UNUSED_SLOT).sort((a, b) => order(a.slotKey) - order(b.slotKey)).map((p) => ({
        slotKey: p.slotKey,
        label: slotLabel(p.slotKey, review.template.requiredPhotos.find((s) => s.key === p.slotKey)?.label ?? (p.slotKey ?? '')),
        thumbUrl: (p.thumbPath && urls[p.thumbPath]) || '',
        displayUrl: (p.displayPath && urls[p.displayPath]) || '',
        hash: p.fileHash ?? null,
        capturedAt: p.capturedAt ?? null,
        stage: p.slotKey === 'damage' ? '損傷・追加の写真' : isPod(p.slotKey) ? POD_STAGE : p.slotKey === FREE_SLOT ? `作業写真${p.capturedAt ? ` ${dayLabel(p.capturedAt)}` : ''}` : flow.stages.find((s) => s.key === slotStage(p.slotKey ?? ''))?.label,
      })),
    })),
  };
}
