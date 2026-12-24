import type { Photo, RequiredPhotoSlot } from '../domain/types';
import { slotsOf, type Flow } from '../domain/flows';
import { DAMAGE_SLOT, FREE_SLOT, UNUSED_SLOT } from '../domain/review';
import { POD_SLOTS, POD_STAGE } from '../domain/pod';
import { slotLabel } from '../domain/slotText';
import { shortDate } from '../domain/cut';
import { takenAt } from '../ui/CheckTable';
import { C, FONT } from '../ui/tokens';

const day = (iso: string | null) => { if (!iso) return ''; const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/** 「撮るだけ」で届いた写真。撮影日ごとに並び、何もしなくてもこのままレポートに載る。 */
export function FreePhotos({ photos, slots, flow, urls, readOnly, onMove, onZoom }: {
  photos: Photo[]; slots: RequiredPhotoSlot[]; flow: Flow; urls: Record<string, string>; readOnly: boolean;
  onMove: (photoId: string, slotKey: string) => void; onZoom: (url: string) => void;
}) {
  const free = photos.filter((p) => p.slotKey === FREE_SLOT);
  const unused = photos.filter((p) => p.slotKey === UNUSED_SLOT);
  if (!free.length && !unused.length) return null;
  const filled = new Set(photos.map((p) => p.slotKey));
  const days = [...new Set(free.map((p) => day(p.capturedAt)))];
  const card = (p: Photo, locked = readOnly) => {
    const url = p.thumbPath ? urls[p.thumbPath] : undefined;
    const large = (p.displayPath && urls[p.displayPath]) || url;
    return (
      <div key={p.id} style={{ width: 150 }}>
        {url ? <img src={url} alt="作業写真" onClick={() => large && onZoom(large)} style={{ ...sx.img, cursor: 'zoom-in' }} /> : <div style={sx.img} />}
        <div style={{ fontSize: 11.5, color: C.text, margin: '4px 0' }}>{p.capturedAt ? takenAt(p.capturedAt) : ''}</div>
        {!locked && (
          <select aria-label="写真の振り分け" value={p.slotKey ?? FREE_SLOT} onChange={(e) => onMove(p.id, e.target.value)} style={sx.select}>
            <option value={FREE_SLOT}>作業写真として載せる</option>
            <option value={DAMAGE_SLOT}>損傷の写真にする</option>
            <option value={UNUSED_SLOT}>レポートに載せない</option>
            {flow.stages.filter((st) => st.key !== 'deliver').map((st) => (
              <optgroup key={st.key} label={st.label}>
                {slotsOf(st, slots).map((s) => <option key={s.key} value={s.key} disabled={filled.has(s.key)}>{slotLabel(s.key, s.label)}{filled.has(s.key) ? '(済み)' : ''}</option>)}
              </optgroup>
            ))}
            <optgroup label={POD_STAGE}>{POD_SLOTS.map((k) => <option key={k} value={k}>{slotLabel(k)}</option>)}</optgroup>
          </select>
        )}
      </div>
    );
  };
  return (
    <div style={{ marginBottom: 20 }}>
      {free.length > 0 && <div style={sx.head}>作業写真 {free.length}枚</div>}
      {!readOnly && free.length > 0 && <p style={{ margin: '0 0 12px', fontSize: 13, color: C.text }}>このままレポートに載せられます。撮影箇所を決めたい写真だけ、下の欄で選んでください。</p>}
      {days.map((d) => (
        <div key={d} style={{ marginBottom: 14 }}>
          <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>{d ? shortDate(d) : '日時なし'}</div>
          <div style={sx.grid}>{free.filter((p) => day(p.capturedAt) === d).map((p) => card(p))}</div>
        </div>
      ))}
      {unused.length > 0 && <details style={{ fontSize: 13 }}><summary style={{ cursor: 'pointer', color: C.text }}>レポートに載せない写真 {unused.length}枚</summary><div style={{ ...sx.grid, marginTop: 10 }}>{unused.map((p) => card(p, false))}</div></details>}
    </div>
  );
}
const sx = {
  head: { fontSize: 15, fontWeight: 700, borderBottom: `1px solid ${C.lineStrong}`, paddingBottom: 5, marginBottom: 10 } as const,
  grid: { display: 'flex', flexWrap: 'wrap' as const, gap: 12 } as const,
  img: { display: 'block', width: 150, height: 112, objectFit: 'cover' as const, borderRadius: 4, background: C.surfaceAlt } as const,
  select: { width: '100%', fontFamily: FONT.sans, fontSize: 12.5, padding: '6px 4px', border: `1px solid ${C.lineStrong}`, borderRadius: 4, background: C.white, color: C.textStrong } as const,
};
