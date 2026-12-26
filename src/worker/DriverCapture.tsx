import { useEffect, useState, type ReactNode } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { getDriverClient } from '../admin/repoFactory';
import { POD } from '../domain/pod';
import { cargoText } from '../domain/viewer';
import { isPendingNo } from '../domain/workKind';
import { Brand, PageShell } from '../ui/kit';
import { SampleNote } from '../ui/SampleNote';
import { SlotDiagram } from '../ui/SlotDiagram';
import { C, FONT } from '../ui/tokens';
import type { DriverCargo, DriverClient, DriverJob } from './driverClient';
import { SendFlow } from './SendFlow';
import { SEND_TEXT, type SendText } from './sendText';
import { drainShots } from './sendPhoto';
import { DRIVER_LANGS, DRIVER_TEXT, initialLang, saveLang, type DriverLang, type DriverText } from './driverText';
import { useShooter, type Tile } from './useShooter';

type Step = 'cargo' | 'doc' | 'cmr';

/**
 * 配送ドライバー用。荷物と、サイン済みの受領書(必要なら CMR も)を撮るだけ。
 * 名前の入力はない。撮って「送信する」を押し、確認すると届く。
 */
export function DriverCapture({ client = getDriverClient(), sample }: { client?: DriverClient; sample?: boolean } = {}) {
  const token = useParams().token ?? '';
  const { search } = useLocation();
  const [lang, setLang] = useState<DriverLang>(() => initialLang(search));
  const t = DRIVER_TEXT[lang]; const s = SEND_TEXT[lang];
  useEffect(() => { const was = document.documentElement.lang; document.documentElement.lang = lang; return () => { document.documentElement.lang = was; }; }, [lang]);
  const head = (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
      <Brand />
      <label style={sx.lang}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18" /></svg>
        <select aria-label={t.lang} value={lang} onChange={(e) => { const l = e.target.value as DriverLang; setLang(l); saveLang(l); }} style={sx.langSelect}>
          {DRIVER_LANGS.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
        </select>
      </label>
    </div>
  );
  const [job, setJob] = useState<DriverJob | null>(null);
  const [bad, setBad] = useState<'link' | 'net' | null>(null);
  const [activeId, setActiveId] = useState('');
  const { tiles, online, known, add, remove, send } = useShooter({ client, token, sample, pod: true });

  useEffect(() => {
    let off = false;
    (async () => {
      if (!sample) await drainShots(client, known.current, true);
      const j = await client.bootstrap(token);
      if (off) return;
      if (!j || !j.containers.length) { setBad('link'); return; }
      setJob(j); setActiveId((j.containers.find((c) => !c.cargo || !c.doc || (j.needCmr && !c.cmr)) ?? j.containers[0]).id);
    })().catch(() => !off && setBad('net'));
    return () => { off = true; };
  }, [client, token, sample, known]);

  if (bad) return <PageShell style={sx.page}>{head}<p style={{ fontSize: 15 }}>{bad === 'net' ? t.badNet : t.badLink}</p></PageShell>;
  if (!job) return <PageShell style={sx.page}>{null}</PageShell>;

  const active = job.containers.find((c) => c.id === activeId) ?? job.containers[0];
  const name = (c: DriverCargo) => (isPendingNo(c.no) && job.bookingNo ? `${job.bookingNo}${job.containers.length > 1 ? `(${job.containers.indexOf(c) + 1})` : ''}` : c.no);
  const of = (c: DriverCargo, k: string) => tiles.filter((x) => x.containerId === c.id && x.slotKey === k);
  const needs: Step[] = job.needCmr ? ['cargo', 'doc', 'cmr'] : ['cargo', 'doc'];
  const count = (c: DriverCargo, k: Step) => c[k] + of(c, POD[k]).filter((x) => x.state === 'sent').length;
  const done = (c: DriverCargo) => needs.every((k) => count(c, k) > 0);
  const waiting = tiles.filter((x) => x.state === 'waiting').length;
  const failed = tiles.some((x) => x.state === 'failed');
  const rest = job.containers.filter((c) => !done(c));
  // 撮り始めた貨物のうち、荷物か受領書がまだないもの
  const missing = [...new Set(job.containers.filter((c) => tiles.some((x) => x.containerId === c.id && x.state !== 'sent')).flatMap((c) => needs.filter((k) => !c[k] && !of(c, POD[k]).length).map((k) => (job.containers.length > 1 ? `${name(c)} ${t[k]}` : t[k]))))];
  const cam = (k: string) => (
    <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => { add(e.target.files, active.id, k); e.target.value = ''; }} />
  );
  const step = (n: number, k: Step, title: string, hint: string, after?: ReactNode) => {
    const shots = of(active, POD[k]); const ok = count(active, k) > 0;
    return (
      <section style={{ ...sx.step, borderColor: ok ? C.teal : C.lineStrong }}>
        <div style={sx.head}>
          <span style={{ ...sx.num, background: ok ? C.teal : C.navy }} aria-hidden="true">{ok ? '✓' : n}</span>
          <div style={{ minWidth: 0 }}><h2 style={sx.title}>{title}</h2><div style={{ fontSize: 13.5, color: C.text }}>{ok ? t.arrived(count(active, k)) : hint}</div></div>
          {!shots.length && !ok && <span style={{ marginLeft: 'auto' }}><SlotDiagram slotKey={POD[k]} width={76} /></span>}
        </div>
        {shots.length > 0 && <Shots t={t} s={s} onRemove={remove} tiles={shots} large={k !== 'cargo'} />}
        {shots.length > 0 && after}
        <label style={ok || shots.length ? sx.again : sx.shoot}>{ok || shots.length ? t.again : t.shoot}{cam(POD[k])}</label>
      </section>
    );
  };

  return (
    <PageShell style={sx.page}>
      {sample && <SampleNote>配送ドライバーの画面を試せます。写真は送信・保存されません。<a href="/sample" style={{ color: C.teal }}>見本の一覧へ戻る</a></SampleNote>}
      {head}
      {job.containers.length > 1 && (
        <div role="group" aria-label={t.tabs} style={sx.tabs}>
          {job.containers.map((c) => <button key={c.id} type="button" aria-pressed={c.id === active.id} onClick={() => setActiveId(c.id)} style={{ ...sx.tab, ...(c.id === active.id ? sx.tabOn : {}) }}>{done(c) ? '✓ ' : ''}{name(c)}</button>)}
        </div>
      )}
      <h1 style={sx.no}>{name(active)}</h1>
      <div style={{ fontSize: 14, color: C.text }}>{cargoText(job) ?? t.fallback}</div>
      {job.place && <div style={{ marginTop: 8, fontSize: 15, overflowWrap: 'anywhere' }}><span style={{ fontSize: 13, color: C.text }}>{t.msg.place}</span><br /><b>{job.place}</b></div>}

      {step(1, 'cargo', t.cargo, t.cargoHint)}
      {step(2, 'doc', t.doc, t.docHint,
        <p style={{ margin: '8px 0 0', fontSize: 13.5 }}>{t.docCheck}</p>)}
      {job.needCmr && step(3, 'cmr', t.cmr, t.cmrHint, <p style={{ margin: '8px 0 0', fontSize: 13.5 }}>{t.docCheck}</p>)}

      <div role="status" style={{ ...sx.status, ...(waiting || !online || failed ? { background: C.cautionTint } : done(active) ? { background: C.teal, color: C.white } : {}) }}>
        {failed ? s.leftText
          : waiting || !online ? t.statusWaiting(waiting)
          : done(active) ? <><b style={{ fontSize: 18 }}>{t.doneTitle}</b><div>{rest.length ? t.doneRest(rest.length) : t.doneText}</div></>
          : s.idle}
      </div>

      <label style={sx.ng}>{t.ng}{cam(POD.ng)}</label>
      {of(active, POD.ng).length > 0 && <Shots t={t} s={s} onRemove={remove} tiles={of(active, POD.ng)} />}
      <SendFlow tiles={tiles} send={send} t={s} missing={missing} note={rest.length && rest.length < job.containers.length ? t.doneRest(rest.length) : null} sample={sample} />
    </PageShell>
  );
}

function Shots({ t, s, onRemove, tiles, large }: { t: DriverText; s: SendText; onRemove: (id: string) => void; tiles: Tile[]; large?: boolean }) {
  return (
    <ul style={{ ...sx.grid, gridTemplateColumns: large ? '1fr' : 'repeat(3, minmax(0, 1fr))' }}>
      {tiles.map((x, i) => (
        <li key={x.id} style={{ minWidth: 0, position: 'relative' }}>
          <img src={x.url} alt={t.photoAlt} style={{ ...sx.img, ...(large ? { objectFit: 'contain', aspectRatio: 'auto', maxHeight: i ? 120 : 320 } : {}) }} />
          {x.state !== 'sent' && x.state !== 'sending' && <button type="button" aria-label={s.remove} onClick={() => onRemove(x.id)} style={sx.x}>×</button>}
          <span style={{ fontSize: 12, color: x.state === 'sent' ? C.positive : x.state === 'sending' || x.state === 'ready' ? C.text : C.negative }}>{x.state === 'ready' ? s.ready : t[x.state]}</span>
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
  lang: { display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 } as const,
  langSelect: { fontFamily: FONT.sans, fontSize: 16, fontWeight: 700, padding: '9px 8px', border: `1px solid ${C.navy}`, borderRadius: 4, background: C.white, color: C.textStrong } as const,
  no: { fontSize: 25, margin: '18px 0 2px', overflowWrap: 'anywhere' as const } as const,
  step: { marginTop: 16, padding: 14, border: '1px solid', borderRadius: 4 } as const,
  head: { display: 'flex', gap: 12, alignItems: 'center' } as const,
  num: { flexShrink: 0, width: 32, height: 32, borderRadius: 999, color: C.white, fontWeight: 700, fontSize: 16, display: 'flex', alignItems: 'center', justifyContent: 'center' } as const,
  title: { fontSize: 18, margin: 0 } as const,
  shoot: { ...btn, minHeight: 72, background: C.teal, color: C.white, fontSize: 20 } as const,
  again: { ...btn, minHeight: 48, border: `1px solid ${C.lineStrong}`, background: C.white, fontSize: 14 } as const,
  ng: { ...btn, minHeight: 50, padding: '6px 12px', textAlign: 'center' as const, border: `1px solid ${C.negative}`, color: C.negative, background: C.white, fontSize: 14 } as const,
  status: { marginTop: 16, padding: '12px 14px', background: C.surfaceAlt, fontSize: 13.5, lineHeight: 1.6 } as const,
  x: { position: 'absolute' as const, top: 4, right: 4, width: 36, height: 36, padding: 0, border: 0, borderRadius: 999, background: 'rgba(15,27,38,.78)', color: C.white, fontSize: 22, lineHeight: '36px', cursor: 'pointer' } as const,
  grid: { listStyle: 'none', margin: '12px 0 0', padding: 0, display: 'grid', gap: 8 } as const,
  img: { display: 'block', width: '100%', aspectRatio: '4 / 3', objectFit: 'cover' as const, borderRadius: 4, background: C.surfaceAlt } as const,
};
