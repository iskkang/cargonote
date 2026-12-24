import { useEffect, useState, type ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import { getDriverClient } from '../admin/repoFactory';
import { POD } from '../domain/pod';
import { cargoText } from '../domain/viewer';
import { isPendingNo } from '../domain/workKind';
import { Brand, PageShell } from '../ui/kit';
import { SampleNote } from '../ui/SampleNote';
import { SlotDiagram } from '../ui/SlotDiagram';
import { C, FONT } from '../ui/tokens';
import type { DriverCargo, DriverClient, DriverJob } from './driverClient';
import { drainShots } from './sendPhoto';
import { TILE_STATE, useShooter, type Tile } from './useShooter';

/**
 * 配送ドライバー用。荷物と、サイン済みの受領書を撮るだけ。
 * 名前の入力も送信ボタンもない。2つそろうと「完了」と分かる。
 */
export function DriverCapture({ client = getDriverClient(), sample }: { client?: DriverClient; sample?: boolean } = {}) {
  const token = useParams().token ?? '';
  const [job, setJob] = useState<DriverJob | null>(null);
  const [bad, setBad] = useState<'link' | 'net' | null>(null);
  const [activeId, setActiveId] = useState('');
  const { tiles, online, known, add } = useShooter({ client, token, sample, pod: true });

  useEffect(() => {
    let off = false;
    (async () => {
      if (!sample) await drainShots(client, known.current, true);
      const j = await client.bootstrap(token);
      if (off) return;
      if (!j || !j.containers.length) { setBad('link'); return; }
      setJob(j); setActiveId((j.containers.find((c) => !c.cargo || !c.doc) ?? j.containers[0]).id);
    })().catch(() => !off && setBad('net'));
    return () => { off = true; };
  }, [client, token, sample, known]);

  if (bad) return <PageShell style={sx.page}><Brand /><p style={{ fontSize: 15 }}>{bad === 'net' ? '読み込めませんでした。電波の届く場所で、もう一度リンクを開いてください。' : 'このリンクは使えません。期限が切れているか、リンクが途中で切れている可能性があります。依頼元へご確認ください。'}</p></PageShell>;
  if (!job) return <PageShell style={sx.page}>{null}</PageShell>;

  const active = job.containers.find((c) => c.id === activeId) ?? job.containers[0];
  const name = (c: DriverCargo) => (isPendingNo(c.no) && job.bookingNo ? `${job.bookingNo}${job.containers.length > 1 ? `(${job.containers.indexOf(c) + 1})` : ''}` : c.no);
  const of = (c: DriverCargo, k: string) => tiles.filter((x) => x.containerId === c.id && x.slotKey === k);
  const count = (c: DriverCargo, k: 'cargo' | 'doc') => c[k] + of(c, POD[k]).filter((x) => x.state === 'sent').length;
  const done = (c: DriverCargo) => count(c, 'cargo') > 0 && count(c, 'doc') > 0;
  const busy = tiles.filter((x) => x.state === 'sending').length;
  const waiting = tiles.filter((x) => x.state === 'waiting').length;
  const failed = tiles.some((x) => x.state === 'failed');
  const rest = job.containers.filter((c) => !done(c));
  const cam = (k: string) => (
    <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => { add(e.target.files, active.id, k); e.target.value = ''; }} />
  );
  const step = (n: number, k: 'cargo' | 'doc', title: string, hint: string, after?: ReactNode) => {
    const shots = of(active, POD[k]); const ok = count(active, k) > 0;
    return (
      <section style={{ ...sx.step, borderColor: ok ? C.teal : C.lineStrong }}>
        <div style={sx.head}>
          <span style={{ ...sx.num, background: ok ? C.teal : C.navy }} aria-hidden="true">{ok ? '✓' : n}</span>
          <div style={{ minWidth: 0 }}><h2 style={sx.title}>{title}</h2><div style={{ fontSize: 13.5, color: C.text }}>{ok ? `${count(active, k)}枚 届いています` : hint}</div></div>
          {!shots.length && !ok && <span style={{ marginLeft: 'auto' }}><SlotDiagram slotKey={POD[k]} width={76} /></span>}
        </div>
        {shots.length > 0 && <Shots tiles={shots} large={k === 'doc'} />}
        {shots.length > 0 && after}
        <label style={ok || shots.length ? sx.again : sx.shoot}>{ok || shots.length ? '撮り直す・追加で撮る' : '撮影する'}{cam(POD[k])}</label>
      </section>
    );
  };

  return (
    <PageShell style={sx.page}>
      {sample && <SampleNote>配送ドライバーの画面を試せます。写真は送信・保存されません。<a href="/sample" style={{ color: C.teal }}>見本の一覧へ戻る</a></SampleNote>}
      <Brand />
      {job.containers.length > 1 && (
        <div role="group" aria-label="配達する貨物" style={sx.tabs}>
          {job.containers.map((c) => <button key={c.id} type="button" aria-pressed={c.id === active.id} onClick={() => setActiveId(c.id)} style={{ ...sx.tab, ...(c.id === active.id ? sx.tabOn : {}) }}>{done(c) ? '✓ ' : ''}{name(c)}</button>)}
        </div>
      )}
      <h1 style={sx.no}>{name(active)}</h1>
      <div style={{ fontSize: 14, color: C.text }}>{cargoText(job) ?? '配達の記録'}</div>

      {step(1, 'cargo', '引き渡した荷物', '届け先に置いた状態で、全体を撮ってください')}
      {step(2, 'doc', 'サイン済みの受領書', '書類全体とサインが入るように撮ってください',
        <p style={{ margin: '8px 0 0', fontSize: 13.5 }}>文字とサインは読めますか。ぼやけていたら撮り直してください。</p>)}

      <div role="status" style={{ ...sx.status, ...(waiting || !online || failed ? { background: C.cautionTint } : done(active) && !busy ? { background: C.teal, color: C.white } : {}) }}>
        {failed ? '送れなかった写真があります。もう一度撮ってください。'
          : waiting || !online ? `電波が弱いため${waiting}枚が残っています。つながったときに、この画面を開いていれば自動で送ります。`
          : busy ? `あと${busy}枚を送信しています。画面を閉じずにお待ちください。`
          : done(active) ? <><b style={{ fontSize: 18 }}>配達の記録が届きました</b><div>{rest.length ? `残り${rest.length}件です。上の番号を選んで続けてください。` : 'お疲れさまでした。このまま画面を閉じてください。'}</div></>
          : '撮った写真は自動で届きます。送信の操作はありません。'}
      </div>

      <label style={sx.ng}>傷・数量違いを指摘されたとき、その箇所を撮る{cam(POD.ng)}</label>
      {of(active, POD.ng).length > 0 && <Shots tiles={of(active, POD.ng)} />}
    </PageShell>
  );
}

function Shots({ tiles, large }: { tiles: Tile[]; large?: boolean }) {
  return (
    <ul style={{ ...sx.grid, gridTemplateColumns: large ? '1fr' : 'repeat(3, minmax(0, 1fr))' }}>
      {tiles.map((x, i) => (
        <li key={x.id} style={{ minWidth: 0 }}>
          <img src={x.url} alt="撮った写真" style={{ ...sx.img, ...(large ? { objectFit: 'contain', aspectRatio: 'auto', maxHeight: i ? 120 : 320 } : {}) }} />
          <span style={{ fontSize: 12, color: x.state === 'sent' ? C.positive : x.state === 'sending' ? C.text : C.negative }}>{TILE_STATE[x.state]}</span>
        </li>
      ))}
    </ul>
  );
}

const btn = { display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 4, fontWeight: 700, cursor: 'pointer', fontFamily: FONT.sans, marginTop: 12 } as const;
const sx = {
  page: { background: C.white, padding: 16, maxWidth: 480, margin: '0 auto', fontFamily: FONT.sans, color: C.textStrong } as const,
  tabs: { display: 'flex', gap: 6, overflowX: 'auto' as const, margin: '16px 0 0', paddingBottom: 4 } as const,
  tab: { flexShrink: 0, padding: '10px 14px', fontSize: 14, fontWeight: 700, fontFamily: FONT.sans, border: `1px solid ${C.lineStrong}`, borderRadius: 4, background: C.white, color: C.textStrong, cursor: 'pointer' } as const,
  tabOn: { background: C.navy, borderColor: C.navy, color: C.white } as const,
  no: { fontSize: 25, margin: '18px 0 2px', overflowWrap: 'anywhere' as const } as const,
  step: { marginTop: 16, padding: 14, border: '1px solid', borderRadius: 4 } as const,
  head: { display: 'flex', gap: 12, alignItems: 'center' } as const,
  num: { flexShrink: 0, width: 32, height: 32, borderRadius: 999, color: C.white, fontWeight: 700, fontSize: 16, display: 'flex', alignItems: 'center', justifyContent: 'center' } as const,
  title: { fontSize: 18, margin: 0 } as const,
  shoot: { ...btn, minHeight: 72, background: C.teal, color: C.white, fontSize: 20 } as const,
  again: { ...btn, minHeight: 48, border: `1px solid ${C.lineStrong}`, background: C.white, fontSize: 14 } as const,
  ng: { ...btn, minHeight: 50, padding: '6px 12px', textAlign: 'center' as const, border: `1px solid ${C.negative}`, color: C.negative, background: C.white, fontSize: 14 } as const,
  status: { marginTop: 16, padding: '12px 14px', background: C.surfaceAlt, fontSize: 13.5, lineHeight: 1.6 } as const,
  grid: { listStyle: 'none', margin: '12px 0 0', padding: 0, display: 'grid', gap: 8 } as const,
  img: { display: 'block', width: '100%', aspectRatio: '4 / 3', objectFit: 'cover' as const, borderRadius: 4, background: C.surfaceAlt } as const,
};
