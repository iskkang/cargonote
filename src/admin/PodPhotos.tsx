import type { Photo } from '../domain/types';
import { POD, POD_SLOTS, POD_STAGE, isPod } from '../domain/pod';
import { UNUSED_SLOT } from '../domain/review';
import { slotLabel } from '../domain/slotText';
import { Badge, Button } from '../ui/kit';
import { takenAt } from '../ui/CheckTable';
import { C, FONT } from '../ui/tokens';

/** 配達のときに届いた写真。発行後に届くことが多いので、発行済みでも外せるようにする。受領書と CMR は、人が中身を見て確認する。 */
export function PodPhotos({ photos, urls, onMove, onZoom, onConfirm, onRedo }: { photos: Photo[]; urls: Record<string, string>; onMove: (id: string, slotKey: string) => void; onZoom: (url: string) => void; onConfirm: (id: string) => void; onRedo: (id: string) => void }) {
  const pod = photos.filter((p) => isPod(p.slotKey)).sort((a, b) => POD_SLOTS.indexOf(a.slotKey!) - POD_SLOTS.indexOf(b.slotKey!) || (a.capturedAt ?? '').localeCompare(b.capturedAt ?? ''));
  if (!pod.length) return null;
  return (
    <div style={{ marginBottom: 20 }}>
      <div style={sx.head}>{POD_STAGE}</div>
      {pod.some((p) => p.confirmed === false) && <p style={{ margin: '0 0 10px', fontSize: 13.5, color: C.textStrong }}>写真を押すと拡大します。書類の種類、サイン、文字を見てから「確認しました」を押してください。</p>}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
        {pod.map((p) => {
          const url = p.thumbPath ? urls[p.thumbPath] : undefined;
          const large = (p.displayPath && urls[p.displayPath]) || url;
          return (
            <div key={p.id} style={{ width: 150 }}>
              {url ? <img src={url} alt={slotLabel(p.slotKey)} onClick={() => large && onZoom(large)} style={{ ...sx.img, cursor: 'zoom-in' }} /> : <div style={sx.img} />}
              <div style={{ fontSize: 12.5, fontWeight: 700, marginTop: 5, color: p.slotKey === POD.ng ? C.negative : C.textStrong }}>{slotLabel(p.slotKey)}</div>
              <div style={{ fontSize: 11.5, color: C.text }}>{p.capturedAt ? takenAt(p.capturedAt) : ''}</div>
              {p.confirmed === undefined ? <button type="button" onClick={() => onMove(p.id, UNUSED_SLOT)} style={sx.link}>レポートに載せない</button> : <>
                <div style={{ marginTop: 5 }}><Badge tone={p.confirmed ? 'positive' : 'caution'}>{p.confirmed ? '確認済み' : '確認が必要'}</Badge></div>
                {!p.confirmed && <Button onClick={() => onConfirm(p.id)} style={{ width: '100%', marginTop: 6, padding: '8px 6px', fontSize: 13 }}>確認しました</Button>}
                <button type="button" onClick={() => onRedo(p.id)} style={sx.link}>撮り直しを頼む</button>
              </>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
const sx = {
  head: { fontSize: 15, fontWeight: 700, borderBottom: `1px solid ${C.lineStrong}`, paddingBottom: 5, marginBottom: 10 } as const,
  img: { display: 'block', width: 150, height: 112, objectFit: 'cover' as const, borderRadius: 4, background: C.surfaceAlt } as const,
  link: { marginTop: 4, padding: 0, border: 0, background: 'none', color: C.teal, fontSize: 12, fontFamily: FONT.sans, textDecoration: 'underline', cursor: 'pointer' } as const,
};
