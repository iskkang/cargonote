import { useEffect, useState } from 'react';
import { isPod } from '../domain/pod';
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
import { SendFlow } from './SendFlow';
import { SEND_TEXT } from './sendText';
import { drainShots } from './sendPhoto';
import { TILE_STATE, useShooter } from './useShooter';

/**
 * 撮るだけの画面。工程も項目も選ばせず、撮った写真を確かめて「送信する」を押すだけ。
 * 確認、完了の知らせのあとに画面を閉じる。
 */
export function QuickCapture({ client = getWorkerClient(), sample }: { client?: WorkerClient; sample?: boolean } = {}) {
  const token = useParams().token ?? '';
  const [job, setJob] = useState<WorkerBundle | null>(null);
  const [bad, setBad] = useState(false);
  const [activeId, setActiveId] = useState('');
  const [before, setBefore] = useState<Record<string, number>>({});
  const { tiles, online, known, add, remove, send } = useShooter({ client, token, sample });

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
        counts[c.id] = ps.filter((p) => p.status === 'uploaded' && !isPod(p.slotKey)).length;
      }
      if (off) return;
      setBefore(counts); setActiveId(b.containers[0].id); setJob(b);
    })().catch(() => !off && setBad(true));
    return () => { off = true; };
  }, [client, token, sample, known]);

  if (bad) return <PageShell style={sx.page}><Brand /><p style={{ fontSize: 15 }}>このリンクは使えません。作業が完了しているか、リンクが途中で切れている可能性があります。依頼元へご確認ください。</p></PageShell>;
  if (!job) return <PageShell style={sx.page}>{null}</PageShell>;

  const active = job.containers.find((c) => c.id === activeId) ?? job.containers[0];
  const pick = (slotKey: string, camera: boolean) => (
    <input type="file" accept="image/*" {...(camera ? { capture: 'environment' as const } : { multiple: true })} hidden
      onChange={(e) => { add(e.target.files, active.id, slotKey); e.target.value = ''; }} />
  );

  const o = job.order; const flow = flowOf(job.template);
  const name = (c: Container) => (isPendingNo(c.containerNo) && o.bookingNo ? `${o.bookingNo}${job.containers.length > 1 ? `(${job.containers.indexOf(c) + 1})` : ''}` : c.containerNo);
  const mine = tiles.filter((x) => x.containerId === active.id);
  const sent = (before[active.id] ?? 0) + mine.filter((x) => x.state === 'sent').length;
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
        <div>{waiting || !online ? `電波が弱いため${waiting}枚が残っています。つながったときに、この画面を開いていれば自動で送ります。`
          : SEND_TEXT.ja.idle}</div>
      </div>

      {mine.length > 0 && (
        <ul style={sx.grid}>
          {mine.map((x) => (
            <li key={x.id} style={{ minWidth: 0, position: 'relative' }}>
              <img src={x.url} alt={x.slotKey === DAMAGE_SLOT ? '傷んだ箇所の写真' : '撮った写真'} style={{ ...sx.img, ...(x.slotKey === DAMAGE_SLOT ? { outline: `2px solid ${C.negative}`, outlineOffset: -2 } : {}) }} />
              {x.state !== 'sent' && x.state !== 'sending' && <button type="button" aria-label={SEND_TEXT.ja.remove} onClick={() => remove(x.id)} style={sx.x}>×</button>}
              <span style={{ fontSize: 12, color: x.state === 'sent' ? C.positive : x.state === 'sending' || x.state === 'ready' ? C.text : C.negative }}>{TILE_STATE[x.state]}</span>
            </li>
          ))}
        </ul>
      )}
      {sample && <p style={sx.foot}><Link to="/sample/work" style={{ color: C.teal }}>項目に沿って撮る画面を見る</Link></p>}
      <SendFlow tiles={tiles} send={send} t={SEND_TEXT.ja} sample={sample} />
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
  x: { position: 'absolute' as const, top: 4, right: 4, width: 36, height: 36, padding: 0, border: 0, borderRadius: 999, background: 'rgba(15,27,38,.78)', color: C.white, fontSize: 22, lineHeight: '36px', cursor: 'pointer' } as const,
  foot: { margin: '26px 0 8px', fontSize: 13.5, textAlign: 'center' as const } as const,
};
