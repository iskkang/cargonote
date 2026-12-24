import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getWorkerClient } from '../admin/repoFactory';
import type { Container } from '../domain/types';
import { DAMAGE_SLOT, FREE_SLOT } from '../domain/review';
import { flowOf } from '../domain/flows';
import { cargoText } from '../domain/viewer';
import { isPendingNo } from '../domain/workKind';
import { Brand, PageShell } from '../ui/kit';
import { SampleNote } from '../ui/SampleNote';
import { C, FONT } from '../ui/tokens';
import type { WorkerBundle, WorkerClient } from './workerClient';
import { enqueueShot, pendingShots } from './offlineQueue';
import { drainShots, sendPhoto } from './sendPhoto';

const rid = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`);
interface Tile { id: string; url: string; containerId: string; damage: boolean; state: 'sending' | 'sent' | 'waiting' | 'failed' }
const STATE = { sending: '送信中', sent: '送信済み', waiting: '電波待ち', failed: '送れませんでした' } as const;

/** アルバムから選んだ写真は撮った日時を使う。端末が日時を渡さないときは今の時刻。 */
export function shotTime(f: { lastModified?: number }, now = Date.now()): string {
  return new Date(f.lastModified && f.lastModified > 0 && f.lastModified <= now ? f.lastModified : now).toISOString();
}

/**
 * 撮るだけの画面。工程も項目も選ばせず、撮った写真はそのまま事務所へ届く。
 * 送信ボタンを置かないので、いつ閉じてもよい。
 */
export function QuickCapture({ client = getWorkerClient(), sample }: { client?: WorkerClient; sample?: boolean } = {}) {
  const token = useParams().token ?? '';
  const [job, setJob] = useState<WorkerBundle | null>(null);
  const [bad, setBad] = useState(false);
  const [activeId, setActiveId] = useState('');
  const [before, setBefore] = useState<Record<string, number>>({});
  const [tiles, setTiles] = useState<Tile[]>([]);
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  const known = useRef(new Set<string>());
  const waitingRef = useRef(false);
  waitingRef.current = tiles.some((x) => x.state === 'waiting');
  const chain = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    let off = false;
    (async () => {
      const b = await client.bootstrap(token);
      if (off) return;
      if (!b || !b.containers.length) { setBad(true); return; }
      if (!sample) await drainShots(client);
      const counts: Record<string, number> = {};
      for (const c of b.containers) {
        const ps = await client.listPhotos(token, c.id).catch(() => []);
        ps.forEach((p) => known.current.add(`${c.id}:${p.slotKey}:${p.fileHash}`));
        counts[c.id] = ps.filter((p) => p.status === 'uploaded').length;
      }
      if (off) return;
      setBefore(counts); setActiveId(b.containers[0].id); setJob(b);
    })().catch(() => !off && setBad(true));
    return () => { off = true; };
  }, [client, token, sample]);

  useEffect(() => {
    const up = async () => {
      setOnline(true);
      if (sample) return;
      await drainShots(client, known.current);
      const left = new Set((await pendingShots().catch(() => [])).map((x) => x.id));
      setTiles((ts) => ts.map((x) => (x.state === 'waiting' && !left.has(x.id) ? { ...x, state: 'sent' } : x)));
    };
    const down = () => setOnline(false);
    // 電波はあるのに送れなかった写真も、開いている間は送り直す。
    const id = setInterval(() => { if (navigator.onLine && waitingRef.current) void up(); }, 20000);
    window.addEventListener('online', up); window.addEventListener('offline', down);
    return () => { clearInterval(id); window.removeEventListener('online', up); window.removeEventListener('offline', down); };
  }, [client, sample]);

  if (bad) return <PageShell style={sx.page}><Brand /><p style={{ fontSize: 15 }}>このリンクは使えません。作業が完了しているか、リンクが途中で切れている可能性があります。依頼元へご確認ください。</p></PageShell>;
  if (!job) return <PageShell style={sx.page}>{null}</PageShell>;

  const active = job.containers.find((c) => c.id === activeId) ?? job.containers[0];
  const set = (id: string, state: Tile['state']) => setTiles((ts) => ts.map((x) => (x.id === id ? { ...x, state } : x)));

  // 大きな写真を一度に縮小すると端末が落ちるので、1枚ずつ順に送る。
  function add(files: FileList | null, slotKey: string) {
    for (const f of Array.from(files ?? [])) {
      const id = rid(); const containerId = active.id;
      const shot = { token, containerId, slotKey, blob: f, capturedAt: shotTime(f) };
      setTiles((ts) => [{ id, url: URL.createObjectURL(f), containerId, damage: slotKey === DAMAGE_SLOT, state: 'sending' }, ...ts]);
      chain.current = chain.current.then(async () => {
        if (sample) { set(id, 'sent'); return; }
        try { await sendPhoto(client, shot, known.current); set(id, 'sent'); }
        catch {
          try { await enqueueShot({ id, ...shot, status: 'pending' }); set(id, 'waiting'); }
          catch { set(id, 'failed'); }
        }
      });
    }
  }
  const pick = (slotKey: string, camera: boolean) => (
    <input type="file" accept="image/*" {...(camera ? { capture: 'environment' as const } : { multiple: true })} hidden
      onChange={(e) => { add(e.target.files, slotKey); e.target.value = ''; }} />
  );

  const o = job.order; const flow = flowOf(job.template);
  const name = (c: Container) => (isPendingNo(c.containerNo) && o.bookingNo ? `${o.bookingNo}${job.containers.length > 1 ? `(${job.containers.indexOf(c) + 1})` : ''}` : c.containerNo);
  const mine = tiles.filter((x) => x.containerId === active.id);
  const sent = (before[active.id] ?? 0) + mine.filter((x) => x.state === 'sent').length;
  const busy = tiles.filter((x) => x.state === 'sending').length;
  const waiting = tiles.filter((x) => x.state === 'waiting').length;

  return (
    <PageShell style={sx.page}>
      {sample && <SampleNote>撮るだけの画面を試せます。写真は送信・保存されません。<a href="/sample" style={{ color: C.teal }}>見本の一覧へ戻る</a></SampleNote>}
      <Brand />
      {job.containers.length > 1 && (
        <div role="group" aria-label="撮影する貨物" style={sx.tabs}>
          {job.containers.map((c) => <button key={c.id} type="button" aria-pressed={c.id === active.id} onClick={() => setActiveId(c.id)} style={{ ...sx.tab, ...(c.id === active.id ? sx.tabOn : {}) }}>{name(c)}</button>)}
        </div>
      )}
      <h1 style={sx.no}>{name(active)}</h1>
      <div style={sx.sub}>{[flow.label, cargoText(o)].filter(Boolean).join(' / ')}</div>

      <label style={sx.shoot}>
        <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true"><path d="M3 7.5h4l1.6-2.5h6.8L17 7.5h4V19H3z" /><circle cx="12" cy="13" r="3.6" /></svg>
        写真を撮る{pick(FREE_SLOT, true)}
      </label>
      <div style={sx.two}>
        <label style={sx.minor}>アルバムから選ぶ{pick(FREE_SLOT, false)}</label>
        <label style={{ ...sx.minor, color: C.negative, borderColor: C.negative }}>傷んだ箇所を撮る{pick(DAMAGE_SLOT, true)}</label>
      </div>

      <div role="status" style={{ ...sx.status, ...(waiting || !online ? sx.warn : {}) }}>
        <b style={{ fontSize: 17 }}>{sent}枚 届いています</b>
        <div>{busy ? `あと${busy}枚を送信しています。画面を閉じずにお待ちください。`
          : waiting || !online ? `電波が弱いため${waiting}枚が残っています。つながったときに、この画面を開いていれば自動で送ります。`
          : '撮った写真は自動で届きます。終わったら、このまま画面を閉じてください。'}</div>
      </div>

      {mine.length > 0 && (
        <ul style={sx.grid}>
          {mine.map((x) => (
            <li key={x.id} style={{ minWidth: 0 }}>
              <img src={x.url} alt={x.damage ? '傷んだ箇所の写真' : '撮った写真'} style={{ ...sx.img, ...(x.damage ? { outline: `2px solid ${C.negative}`, outlineOffset: -2 } : {}) }} />
              <span style={{ fontSize: 12, color: x.state === 'sent' ? C.positive : x.state === 'sending' ? C.text : C.negative }}>{STATE[x.state]}</span>
            </li>
          ))}
        </ul>
      )}
      <p style={sx.foot}>
        {sample ? <Link to="/sample/work" style={{ color: C.teal }}>項目に沿って撮る画面を見る</Link>
          : <Link to={`/c/${token}`} style={{ color: C.teal }}>撮る箇所の見本を見ながら撮る</Link>}
      </p>
    </PageShell>
  );
}

const btn = { display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 4, fontWeight: 700, cursor: 'pointer', fontFamily: FONT.sans } as const;
const sx = {
  page: { background: C.white, padding: 16, maxWidth: 480, margin: '0 auto', fontFamily: FONT.sans, color: C.textStrong } as const,
  tabs: { display: 'flex', gap: 6, overflowX: 'auto' as const, margin: '16px 0 0', paddingBottom: 4 } as const,
  tab: { flexShrink: 0, padding: '10px 14px', fontSize: 14, fontWeight: 700, fontFamily: FONT.sans, border: `1px solid ${C.lineStrong}`, borderRadius: 4, background: C.white, color: C.textStrong, cursor: 'pointer' } as const,
  tabOn: { background: C.navy, borderColor: C.navy, color: C.white } as const,
  no: { fontSize: 25, margin: '18px 0 2px', overflowWrap: 'anywhere' as const } as const,
  sub: { fontSize: 14, color: C.text } as const,
  shoot: { ...btn, gap: 12, marginTop: 18, minHeight: 124, background: C.teal, color: C.white, fontSize: 23 } as const,
  two: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 8 } as const,
  minor: { ...btn, minHeight: 50, fontSize: 14, border: `1px solid ${C.lineStrong}`, background: C.white } as const,
  status: { marginTop: 16, padding: '12px 14px', background: C.surfaceAlt, fontSize: 13.5, lineHeight: 1.6 } as const,
  warn: { background: C.cautionTint } as const,
  grid: { listStyle: 'none', margin: '14px 0 0', padding: 0, display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 } as const,
  img: { display: 'block', width: '100%', aspectRatio: '4 / 3', objectFit: 'cover' as const, borderRadius: 4, background: C.surfaceAlt } as const,
  foot: { margin: '26px 0 8px', fontSize: 13.5, textAlign: 'center' as const } as const,
};
