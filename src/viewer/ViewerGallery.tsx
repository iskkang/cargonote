import { useEffect, useState } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import type { ViewerClient } from './viewerClient';
import { getViewerClient } from '../admin/repoFactory';
import type { ViewerManifest, ViewerContainer, ViewerPhoto } from '../domain/viewer';
import { SlotDiagram } from '../ui/SlotDiagram';
import { SampleNote } from '../ui/SampleNote';
import { PageShell, Brand, Card, Button } from '../ui/kit';
import { CheckTable, takenAt } from '../ui/CheckTable';
import { C, R, SH, FONT } from '../ui/tokens';
import { T, photoLabel } from './i18n';
import { verifyPhotos, type Verified } from './verify';
import { VIEW_LANGS, isViewLang, tr, type ViewLang } from './terms';

async function downloadOne(url: string, name: string) {
  try {
    const res = await fetch(url);
    const blob = await res.blob();
    const href = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = href; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(href);
  } catch {
    window.open(url, '_blank');
  }
}

export function ViewerGallery({ client = getViewerClient(), sample }: { client?: ViewerClient; sample?: boolean } = {}) {
  const { token } = useParams();
  const [manifest, setManifest] = useState<ViewerManifest | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'invalid' | 'failed'>('loading');
  const [checked, setChecked] = useState<Record<string, Verified> | 'busy' | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const asked = new URLSearchParams(useLocation().search).get('lang');
  const [lang, setLang] = useState<ViewLang>(isViewLang(asked) ? asked : 'ja');
  const L = (x: string) => tr(lang, x);
  const t = T.ja;
  useEffect(() => { const was = document.documentElement.lang; document.documentElement.lang = lang; return () => { document.documentElement.lang = was; }; }, [lang]);

  const load = () => {
    setState('loading');
    client.bootstrap(token ?? '')
      .then((m) => { if (m) { setManifest(m); setState('ok'); } else setState('invalid'); })
      .catch(() => setState('failed'));
  };
  useEffect(load, [client, token]);

  if (state === 'loading') return <PageShell>{null}</PageShell>;
  if (state !== 'ok' || !manifest) {
    const failed = state === 'failed';
    return (
      <PageShell style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ fontFamily: FONT.sans, fontSize: 16, lineHeight: 1.7, color: C.textStrong, maxWidth: 440, padding: 24 }}>
          <p style={{ fontWeight: 700, margin: '0 0 6px' }}>{L(failed ? '読み込めませんでした。' : 'このリンクでは写真を見られません。')}</p>
          <p style={{ fontSize: 14, margin: '0 0 16px' }}>{L(failed ? '通信を確認してもう一度お試しください。' : '発行元が公開を止めたか、リンクが途中で切れています。送られた方へご確認ください。')}</p>
          {failed && <Button onClick={load}>{L('再読み込み')}</Button>}
        </div>
      </PageShell>
    );
  }

  const allPhotos = manifest.containers.flatMap((c) =>
    c.photos.map((p) => ({ ...p, containerNo: c.containerNo })));
  const total = allPhotos.length;
  const allSelected = total > 0 && selected.size === total;

  function toggle(key: string) {
    setSelected((prev) => { const n = new Set(prev); n.has(key) ? n.delete(key) : n.add(key); return n; });
  }
  function toggleAll() {
    setSelected(allSelected ? new Set() : new Set(allPhotos.map((p) => p.displayUrl)));
  }
  const shown = allPhotos.map((p) => p.displayUrl).filter(Boolean);
  async function verify() {
    setChecked('busy');
    const got = await client.verify!(token ?? '').catch(() => null);
    setChecked(got ? await verifyPhotos(shown, got) : Object.fromEntries(shown.map((u) => [u, { state: 'unknown' as const }])));
  }
  const results = checked && checked !== 'busy' ? checked : null;
  const states = results ? Object.values(results).map((x) => x.state) : [];
  const verdict = !results ? null : states.includes('different') ? { ok: false, text: '受信したときと違う写真があります。発行元へご確認ください。' }
    : states.includes('unknown') ? { ok: null, text: '照合できない写真があります。時間をおいてもう一度お試しください。' } : { ok: true, text: 'すべての写真が、受信したときのままです。' };
  async function downloadSelected() {
    for (const p of allPhotos) {
      if (selected.has(p.displayUrl)) await downloadOne(p.displayUrl, `${p.containerNo}-${p.label || p.slotKey || 'photo'}.jpg`);
    }
  }

  return (
    <PageShell>
      <div style={sx.inner}>
        {/* Header */}
        <header style={sx.hero}>
          <Brand />
          <div style={sx.heroRight}>
            <div style={sx.heroTitle}>{L(t.report)}</div>
            <div style={sx.subtitle}>{[manifest.flowLabel && L(manifest.flowLabel), manifest.customer, manifest.cargo].filter(Boolean).join(' / ')}</div>
          </div>
        </header>

        {/* Export bar */}
        {sample && <SampleNote>受け取る方に届くレポートの見本です。貨物は架空のもので、写真の代わりに図を入れています。</SampleNote>}
        <div style={sx.exportBar} className="no-print">
          {sample ? <a href="/sample" style={{ color: C.teal, fontWeight: 700, fontSize: 14 }}>見本の一覧へ戻る</a> : <label style={sx.selAll}>
            <input type="checkbox" checked={allSelected} onChange={toggleAll} />
            {L(t.selectAll)}
          </label>}
          <span style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <select aria-label="Language" value={lang} onChange={(e) => setLang(e.target.value as ViewLang)} style={sx.lang}>{VIEW_LANGS.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}</select>
          {!sample && client.verify && shown.length > 0 && <Button variant="ghost" onClick={verify} disabled={checked === 'busy'}>{L(checked === 'busy' ? '照合中…' : '写真を照合する')}</Button>}
          <Button variant="ghost" onClick={() => window.print()}>{L('印刷・PDF 保存')}</Button>
          {!sample && <Button onClick={downloadSelected} disabled={selected.size === 0}>
            {L(t.download)}{selected.size ? ` (${selected.size})` : ''}
          </Button>}
          </span>
        </div>

        {verdict && <div role="status" style={{ ...sx.verdict, borderLeftColor: verdict.ok ? C.positive : verdict.ok === false ? C.negative : C.caution }}>{L(verdict.text)}</div>}

        {/* Per-container sections */}
        {manifest.containers.map((c) => (
          <div key={c.containerNo} className="cn-viewer" style={{ marginBottom: 22 }}>
            <div>{stagesOf(c).map((st) => {
              const photos = c.photos.filter((p) => (p.stage ?? '') === st);
              const times = photos.map((p) => p.capturedAt).filter((x): x is string => !!x).sort();
              return (
                <section key={st} style={{ marginBottom: 24 }}>
                  {st && <h2 style={sx.stage}><span>{L(st)}</span>{times[0] && <span style={sx.stageTime}>{takenAt(times[0])}</span>}</h2>}
                  <CheckTable rows={(c.checks ?? []).filter((r) => r.stage === st).map((r) => ({ ...r, label: L(r.label), value: L(r.value) }))} />
                  <PhotoGrid container={{ ...c, photos }} selected={selected} onToggle={toggle} lang={lang} results={results} />
                </section>
              );
            })}</div>
            <DetailsPanel container={c} date={manifest.date} customer={manifest.customer} route={manifest.route} booking={manifest.bookingNo} vessel={manifest.vessel} m={manifest} L={L} />
          </div>
        ))}
      </div>
    </PageShell>
  );
}

/** 工程の順に並べる。工程の情報がない以前のレポートは一まとまりで表示する。 */
function stagesOf(c: ViewerContainer): string[] {
  const all = [...(c.checks ?? []).map((r) => r.stage), ...c.photos.map((p) => p.stage ?? '')];
  const seen = c.photos.map((p) => p.stage ?? '');
  return [...new Set([...all.filter((s) => !seen.includes(s)), ...seen])].sort((a, b) => all.indexOf(a) - all.indexOf(b)).sort((a, b) => Number(a.startsWith('損傷')) - Number(b.startsWith('損傷')));
}

function PhotoGrid({ container, selected, onToggle, lang, results }: {
  results: Record<string, Verified> | null;
  container: ViewerContainer; selected: Set<string>; onToggle: (k: string) => void; lang: ViewLang;
}) {
  return (
    <div style={sx.grid}>
      {container.photos.map((p, i) => (
        <PhotoCard key={`${p.slotKey}-${i}`} photo={p} containerNo={container.containerNo}
          checked={selected.has(p.displayUrl)} onToggle={() => onToggle(p.displayUrl)} lang={lang} result={results?.[p.displayUrl]} />
      ))}
    </div>
  );
}

function PhotoCard({ photo, containerNo, checked, onToggle, lang, result }: {
  result?: Verified;
  photo: ViewerPhoto; containerNo: string; checked: boolean; onToggle: () => void; lang: ViewLang;
}) {
  const label = tr(lang, photoLabel(photo.slotKey, photo.label, 'ja'));
  return (
    <div style={sx.card}>
      <div style={sx.imgWrap}>
        {!photo.thumbUrl ? <span style={{ display: 'flex', alignItems: 'center', height: '100%', padding: 12, boxSizing: 'border-box' }}><SlotDiagram slotKey={photo.slotKey ?? ''} width="100%" title={label} /></span> : <>
        <input type="checkbox" checked={checked} onChange={onToggle} aria-label={label} style={sx.check} />
        <a href={photo.displayUrl} target="_blank" rel="noreferrer">
          <img src={photo.thumbUrl} alt={label} style={sx.thumb} />
        </a>
        <button type="button" title="↓" aria-label={label}
          onClick={() => downloadOne(photo.displayUrl, `${containerNo}-${label || 'photo'}.jpg`)}
          style={sx.dl}>↓</button>
        </>}
      </div>
      <div style={sx.tagRow}>
        <span style={sx.tag}>{label}</span>
      </div>
      {photo.capturedAt && <div style={{ fontFamily: FONT.sans, fontSize: 11.5, color: C.text, marginTop: 3 }}>{takenAt(photo.capturedAt)}</div>}
      {result?.state === 'same' && <div style={{ ...sx.result, color: C.positive }}>{tr(lang, '受信時と一致')}<br /><span style={{ fontWeight: 400, color: C.text }}>{tr(lang, '受信')} {takenAt(result.receivedAt)}</span></div>}
      {result?.state === 'different' && <div style={{ ...sx.result, color: C.negative }}>{tr(lang, '受信時と不一致')}</div>}
      {photo.hash && <div style={sx.hashRow} title={`SHA-256 ${photo.hash}`}>{tr(lang, '照合値')} {photo.hash.slice(0, 12)}…</div>}
    </div>
  );
}

function DetailsPanel({ container, date, customer, route, booking, vessel, m, L }: {
  m: ViewerManifest;
  booking?: string | null; vessel?: string | null; container: ViewerContainer; date: string | null; customer: string | null; route: string | null; L: (x: string) => string;
}) {
  return (
    <Card style={{ padding: 18 }}>
      <div style={sx.dTitle}>{container.containerNo}</div>
      {container.sealNo && <DRow label={L('シール番号')} value={container.sealNo} />}
      {booking && <DRow label={L(m.referenceLabel ?? 'Booking No.')} value={booking} />}
      {vessel && <DRow label={L(m.carrierLabel ?? '本船・次航')} value={vessel} />}
      {m.cargo && <DRow label={L('貨物')} value={m.cargo} />}
      <DRow label={L(T.ja.date)} value={date || '—'} />
      <DRow label={L(T.ja.customer)} value={customer || '—'} />
      <DRow label={L(T.ja.route)} value={L(m.flowLabel ?? route ?? '—')} />
      <DRow label={L(T.ja.photos)} value={`${container.photos.length}${L(T.ja.photos) === T.ja.photos ? T.ja.unit : ''}`} />
    </Card>
  );
}

function DRow({ label, value }: { label: string; value: string }) {
  return (
    <div style={sx.dRow}>
      <span style={sx.dLabel}>{label}</span>
      <span style={sx.dValue}>{value}</span>
    </div>
  );
}

const sx = {
  inner: { maxWidth: 980, margin: '0 auto', padding: '24px 20px' } as const,
  hero: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 18, flexWrap: 'wrap' as const, gap: 12 } as const,
  heroRight: { textAlign: 'right' as const } as const,
  heroTitle: { fontFamily: FONT.sans, fontWeight: 700, fontSize: 18, color: C.navy } as const,
  subtitle: { fontFamily: FONT.sans, fontSize: 13, color: C.text, marginTop: 4 } as const,
  stage: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, fontSize: 17, margin: '0 0 10px', paddingBottom: 6, borderBottom: `2px solid ${C.navy}`, fontFamily: FONT.sans } as const,
  stageTime: { fontSize: 13, fontWeight: 400, color: C.text } as const,
  lang: { fontFamily: FONT.sans, fontSize: 14, fontWeight: 700, padding: '8px', border: `1px solid ${C.lineStrong}`, borderRadius: 4, background: C.white, color: C.textStrong } as const,
  exportBar: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, background: C.white, border: `1px solid ${C.line}`, borderRadius: R.lg, padding: '10px 14px', marginBottom: 18, flexWrap: 'wrap' as const } as const,
  verdict: { background: C.white, border: `1px solid ${C.line}`, borderLeft: '5px solid', padding: '12px 16px', marginBottom: 18, fontFamily: FONT.sans, fontSize: 15, fontWeight: 700, color: C.textStrong } as const,
  result: { fontFamily: FONT.sans, fontSize: 12, fontWeight: 700, lineHeight: 1.5, marginTop: 3 } as const,
  selAll: { display: 'flex', alignItems: 'center', gap: 8, fontFamily: FONT.sans, fontSize: 13, fontWeight: 700, color: C.navy, cursor: 'pointer' } as const,
  grid: { display: 'flex', flexWrap: 'wrap' as const, gap: 12, alignContent: 'flex-start' } as const,
  card: { width: 150 } as const,
  imgWrap: { position: 'relative' as const, width: 150, height: 150 } as const,
  thumb: { width: 150, height: 150, objectFit: 'cover' as const, borderRadius: R.md, background: C.surfaceAlt, display: 'block', boxShadow: SH.card } as const,
  check: { position: 'absolute' as const, top: 8, left: 8, width: 18, height: 18, cursor: 'pointer' } as const,
  dl: { position: 'absolute' as const, bottom: 8, right: 8, width: 30, height: 30, borderRadius: 4, border: 0, background: 'rgba(15,27,38,.72)', color: C.white, fontSize: 16, cursor: 'pointer', lineHeight: '30px' } as const,
  tagRow: { display: 'flex', alignItems: 'center', gap: 7, marginTop: 7 } as const,
  tag: { fontFamily: FONT.sans, fontSize: 12, fontWeight: 700, color: C.textStrong } as const,
  hashRow: { fontFamily: 'ui-monospace, monospace', fontSize: 10, color: C.muted, marginTop: 3, letterSpacing: '.02em', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' as const } as const,
  dTitle: { fontFamily: FONT.sans, fontWeight: 700, fontSize: 17, letterSpacing: '.04em', color: C.navy, marginBottom: 12 } as const,
  dRow: { display: 'flex', justifyContent: 'space-between', gap: 10, padding: '7px 0', borderTop: `1px solid ${C.line}`, fontFamily: FONT.sans } as const,
  dLabel: { fontSize: 12, color: C.text } as const,
  dValue: { fontSize: 13, fontWeight: 700, color: C.navy, textAlign: 'right' as const } as const,
} as const;
