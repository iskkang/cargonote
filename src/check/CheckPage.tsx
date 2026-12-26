import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { cargoText } from '../domain/viewer';
import { isPendingNo } from '../domain/workKind';
import { DAMAGE_SLOT } from '../domain/review';
import { takenAt } from '../ui/CheckTable';
import { RequestMessage } from '../ui/RequestMessage';
import { Brand, Button, Card, Field, PageShell, inputStyle } from '../ui/kit';
import { Modal } from '../ui/overlays';
import { C, FONT } from '../ui/tokens';
import { supabaseCheckClient, type CheckClient, type CheckJob, type CheckPhoto } from './checkClient';

export const REASONS = ['ぶれ・重複', '撮り直し', '社外に出せない内容', 'その他'];
const saved = (token: string) => { try { return localStorage.getItem(`concheck-check-${token}`); } catch { return null; } };
const save = (token: string, key: string | null) => { try { key ? localStorage.setItem(`concheck-check-${token}`, key) : localStorage.removeItem(`concheck-check-${token}`); } catch { /* 残せなくても、次に暗証番号を入れれば開ける */ } };

/** 乙仲の画面(/k/:token)。現場の写真を見て、MTL Japan へ送るものを選ぶ。 */
export function CheckPage({ client = supabaseCheckClient }: { client?: CheckClient } = {}) {
  const token = useParams().token ?? '';
  const [state, setState] = useState<'loading' | 'failed' | 'none' | 'new' | 'set' | 'open'>('loading');
  const [key, setKey] = useState<string | null>(null);
  const [job, setJob] = useState<CheckJob | null>(null);

  const start = useCallback(async () => {
    setState('loading');
    try {
      const k = saved(token);
      if (k) {
        const j = await client.list(k);
        if (j) { setKey(k); setJob(j); setState('open'); return; }
        save(token, null);
      }
      setState((await client.status(token)) ?? 'none');
    } catch { setState('failed'); }
  }, [client, token]);
  useEffect(() => { void start(); }, [start]);

  async function enter(k: string) {
    save(token, k);
    const j = await client.list(k);
    if (!j) { setState('none'); return; }
    setKey(k); setJob(j); setState('open');
  }

  if (state === 'open' && key && job) return <Picker client={client} jobKey={key} job={job} reload={async () => { const j = await client.list(key); if (j) setJob(j); }} />;
  return (
    <PageShell>
      <div style={sx.top}><Brand /></div>
      <div style={{ display: 'flex', justifyContent: 'center', padding: '5vh 20px 40px' }}>
        <Card style={{ width: '100%', maxWidth: 420, padding: 26 }}>
          {state === 'loading' ? <p style={sx.p}>読み込み中…</p>
            : state === 'failed' ? <><h1 style={sx.h1}>読み込めませんでした</h1><p style={sx.p}>通信を確認してもう一度お試しください。</p><Button onClick={() => void start()}>再読み込み</Button></>
            : state === 'none' ? <><h1 style={sx.h1}>このリンクは使えません</h1><p style={sx.p}>リンクが途中で切れているか、作業が削除されています。MTL Japan へご確認ください。</p></>
            : <PinForm first={state === 'new'} open={(pin) => client.open(token, pin)} onOpen={enter} onInvalid={() => setState('none')} />}
        </Card>
      </div>
    </PageShell>
  );
}

function PinForm({ first, open, onOpen, onInvalid }: { first: boolean; open: (pin: string) => ReturnType<CheckClient['open']>; onOpen: (key: string) => Promise<void>; onInvalid: () => void }) {
  const [pin, setPin] = useState(''); const [again, setAgain] = useState('');
  const [error, setError] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const p = pin.normalize('NFKC').trim();
    if (!/^\d{4,12}$/.test(p)) return setError('暗証番号は、数字4〜12桁で入力してください。');
    if (first && p !== again.normalize('NFKC').trim()) return setError('2つの暗証番号が一致しません。');
    setBusy(true); setError(null);
    try {
      const r = await open(p);
      if (r.state === 'ok') await onOpen(r.key);
      else if (r.state === 'invalid') onInvalid();
      else setError(r.state === 'locked' ? '続けて間違えたため、15分間は開けません。時間をおいてお試しください。'
        : first ? '先にほかの方が暗証番号を決めています。社内の方にご確認ください。心当たりがなければ、MTL Japan へご連絡ください。' : '暗証番号が違います。');
    } catch { setError('通信を確認してもう一度お試しください。'); } finally { setBusy(false); }
  }
  const box = (v: string, set: (x: string) => void) => <input type="password" inputMode="numeric" autoComplete="off" style={inputStyle} value={v} onChange={(e) => set(e.target.value)} />;
  return (
    <form onSubmit={submit}>
      <h1 style={sx.h1}>{first ? '暗証番号を決めてください' : '暗証番号を入力してください'}</h1>
      <p style={sx.p}>{first ? 'この画面は、暗証番号を知っている方だけが開けます。御社が送るまで、写真は MTL Japan の画面に出ません。社内で共有できる番号にしてください。' : 'この端末で一度開くと、次からは入力が要りません。'}</p>
      <Field label={first ? '暗証番号(数字4〜12桁)' : '暗証番号'}>{box(pin, setPin)}</Field>
      {first && <Field label="もう一度入力">{box(again, setAgain)}</Field>}
      {error && <div role="alert" style={{ color: C.negative, fontSize: 13.5, lineHeight: 1.6, margin: '0 0 12px' }}>{error}</div>}
      <Button type="submit" disabled={busy} style={{ width: '100%' }}>{busy ? '確認中…' : first ? '決めて開く' : '開く'}</Button>
    </form>
  );
}

function Picker({ client, jobKey, job, reload }: { client: CheckClient; jobKey: string; job: CheckJob; reload: () => Promise<void> }) {
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [out, setOut] = useState<Record<string, string>>({});
  const [zoom, setZoom] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [share, setShare] = useState(false);
  const paths = job.photos.flatMap((p) => [p.thumb, p.display]).filter((x): x is string => !!x);
  const pathKey = paths.join();
  useEffect(() => {
    let off = false;
    client.urls(jobKey, paths).then((u) => !off && setUrls(u)).catch(() => !off && setNote({ ok: false, text: '写真を読み込めませんでした。通信を確認して、画面を開き直してください。' }));
    return () => { off = true; };
    // 写真の顔ぶれが変わったときだけ取り直す
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client, jobKey, pathKey]);
  useEffect(() => { const id = setInterval(() => { if (document.visibilityState === 'visible') void reload().catch(() => {}); }, 30000); return () => clearInterval(id); });

  const waiting = job.photos.filter((p) => p.state === 'pending');
  const sent = job.photos.filter((p) => p.state === 'sent');
  const left = job.photos.filter((p) => p.state === 'excluded');
  const send = waiting.filter((p) => out[p.id] === undefined);
  const drop = waiting.filter((p) => out[p.id] !== undefined);
  const damage = drop.filter((p) => p.slotKey === DAMAGE_SLOT).length;
  const nos = job.nos.filter((n) => !isPendingNo(n));
  const title = nos.join('、') || job.bookingNo || '番号未定';

  async function decide(s: CheckPhoto[], d: CheckPhoto[], done: string) {
    setBusy(true); setNote(null);
    try { await client.decide(jobKey, s.map((p) => p.id), d.map((p) => ({ id: p.id, reason: out[p.id] }))); await reload(); setOut({}); setNote({ ok: true, text: done }); }
    catch { setNote({ ok: false, text: '送れませんでした。通信を確認してもう一度お試しください。' }); }
    finally { setBusy(false); setAsking(false); }
  }
  const tile = (p: CheckPhoto, foot: React.ReactNode, dim = false) => {
    const u = (p.thumb && urls[p.thumb]) || (p.display && urls[p.display]);
    return (
      <li key={p.id} data-testid={`photo-${p.state}`} style={{ minWidth: 0, background: C.white, border: `1px solid ${C.line}`, borderRadius: 4, overflow: 'hidden' }}>
        {u ? <button type="button" aria-label="写真を大きく見る" onClick={() => setZoom((p.display && urls[p.display]) || u)} style={sx.imgBtn}><img src={u} alt={p.slotKey === DAMAGE_SLOT ? '傷んだ箇所の写真' : '現場の写真'} style={{ ...sx.img, opacity: dim ? 0.4 : 1 }} /></button> : <div style={sx.img} />}
        <div style={{ padding: 10 }}>
          <div style={{ fontSize: 12.5, color: C.text, marginBottom: 6 }}>{p.capturedAt ? takenAt(p.capturedAt) : ''}{p.slotKey === DAMAGE_SLOT && <b style={{ color: C.negative, display: 'block' }}>傷んだ箇所</b>}</div>
          {foot}
        </div>
      </li>
    );
  };
  const link = job.workerToken ? `${location.origin}/p/${job.workerToken}` : null;
  return (
    <PageShell>
      <div style={sx.top}><Brand /></div>
      <main style={sx.main}>
        <h1 style={{ ...sx.h1, fontSize: 24, overflowWrap: 'anywhere' }}>{title}</h1>
        <p style={{ ...sx.p, margin: '2px 0 0' }}>{[cargoText(job), nos.length ? job.bookingNo : null].filter(Boolean).join(' / ')}</p>
        {note && <div role="status" style={{ ...sx.note, borderColor: note.ok ? C.positive : C.negative }}>{note.text}</div>}

        <section style={{ marginTop: 22 }}>
          <h2 style={sx.h2}>確認待ち {waiting.length}枚</h2>
          {waiting.length === 0 ? <p style={sx.p}>{job.photos.length ? '新しい写真はありません。届くと、ここに出ます。' : '現場からの写真は、まだ届いていません。下の撮影リンクを作業する方へ送ってください。'}</p> : <>
            <p style={{ ...sx.p, margin: '0 0 12px' }}>送らない写真だけ「送らない」を押してください。送らない写真は MTL Japan の画面に出ません。枚数と理由、傷んだ箇所の写真かどうかだけが伝わります。</p>
            <ul style={sx.grid}>
              {waiting.map((p) => tile(p, out[p.id] === undefined
                ? <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}><b style={{ color: C.positive, fontSize: 14 }}>送る</b><Button variant="ghost" onClick={() => setOut({ ...out, [p.id]: REASONS[0] })} style={sx.small}>送らない</Button></div>
                : <div><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, marginBottom: 6 }}><b style={{ color: C.negative, fontSize: 14 }}>送らない</b><Button variant="ghost" onClick={() => setOut(({ [p.id]: _, ...rest }) => rest)} style={sx.small}>戻す</Button></div>
                  <select aria-label="送らない理由" value={out[p.id]} onChange={(e) => setOut({ ...out, [p.id]: e.target.value })} style={{ ...inputStyle, padding: '7px 8px', fontSize: 14 }}>{REASONS.map((r) => <option key={r}>{r}</option>)}</select></div>, out[p.id] !== undefined))}
            </ul>
            <div style={sx.bar}><Button onClick={() => setAsking(true)} disabled={busy} style={{ width: '100%', padding: '14px 16px', fontSize: 17 }}>{send.length ? `${send.length}枚を MTL Japan へ送る` : `${drop.length}枚とも送らない`}</Button></div>
          </>}
        </section>

        {link && <section style={sx.sec}>
          <h2 style={sx.h2}>作業する方へ撮影を頼む</h2>
          <p style={sx.p}>撮った写真は、まずこの画面に届きます。すでにお手元に写真があるときは、ご自身でこのリンクを開いてアルバムから選べます。</p>
          <Button variant="ghost" onClick={() => setShare(!share)}>{share ? '閉じる' : '撮影リンクを送る'}</Button>
          {share && <div style={{ marginTop: 14 }}><RequestMessage subject={`撮影のお願い ${title}`} url={link} testId="worker-link" text={['お世話になっております。', '下記貨物の写真撮影をお願いいたします。', '', `番号:${title}`, cargoText(job) ? `貨物:${cargoText(job)}` : '', '', '下のリンクをスマートフォンで開いて、写真を撮り、「送信する」を押すだけです。', link, '', 'よろしくお願いいたします。'].filter((x, i, a) => !(x === '' && a[i - 1] === '')).join('\n')} /></div>}
        </section>}

        {sent.length > 0 && <section style={sx.sec}><h2 style={sx.h2}>送った写真 {sent.length}枚</h2><p style={sx.p}>あとから傷の申し出があったときは、御社の記録としてもお使いいただけます。</p><ul style={sx.grid}>{sent.map((p) => tile(p, <span style={{ fontSize: 13, color: C.positive }}>送信済み</span>))}</ul></section>}
        {left.length > 0 && <section style={sx.sec}><h2 style={sx.h2}>送らなかった写真 {left.length}枚</h2><ul style={sx.grid}>{left.map((p) => tile(p, <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}><span style={{ fontSize: 13 }}>{p.reason}</span><Button variant="ghost" disabled={busy} onClick={() => void decide([p], [], '1枚を送りました。')} style={sx.small}>送る</Button></div>))}</ul></section>}
      </main>
      {asking && <Modal onClose={() => !busy && setAsking(false)}>
        <div style={{ fontFamily: FONT.sans }}>
          <h2 style={{ ...sx.h2, fontSize: 19 }}>{send.length ? `${send.length}枚を送りますか。` : '送らずに確認を終えますか。'}</h2>
          <p style={{ ...sx.p, margin: '0 0 18px' }}>{send.length > 0 && '送ったあとは取り消せません。'}{drop.length > 0 && `送らない写真は${drop.length}枚${damage ? `(うち傷んだ箇所 ${damage}枚)` : ''}です。あとから送ることもできます。`}</p>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}><Button variant="ghost" disabled={busy} onClick={() => setAsking(false)}>戻る</Button><Button disabled={busy} onClick={() => void decide(send, drop, send.length ? `${send.length}枚を MTL Japan へ送りました。` : '確認を終えました。')}>{busy ? '送信中…' : send.length ? 'はい、送る' : 'はい'}</Button></div>
        </div>
      </Modal>}
      {zoom && <div role="dialog" aria-modal="true" onClick={() => setZoom(null)} style={sx.zoom}><img src={zoom} alt="拡大した写真" style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} /><button type="button" aria-label="閉じる" onClick={() => setZoom(null)} style={sx.x}>×</button></div>}
    </PageShell>
  );
}

const sx = {
  top: { maxWidth: 960, margin: '0 auto', padding: '18px 20px 0' } as const,
  main: { maxWidth: 960, margin: '0 auto', padding: '18px 20px 60px', fontFamily: FONT.sans, color: C.textStrong } as const,
  h1: { fontFamily: FONT.sans, fontSize: 20, fontWeight: 700, color: C.navy, margin: 0 } as const,
  h2: { fontFamily: FONT.sans, fontSize: 17, fontWeight: 700, color: C.navy, margin: '0 0 8px' } as const,
  p: { fontFamily: FONT.sans, fontSize: 14, lineHeight: 1.7, color: C.text, margin: '6px 0 16px' } as const,
  sec: { marginTop: 34, paddingTop: 20, borderTop: `1px solid ${C.lineStrong}` } as const,
  note: { marginTop: 14, padding: '12px 14px', background: C.white, borderLeft: '4px solid', fontSize: 14.5, fontWeight: 700 } as const,
  grid: { listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 10 } as const,
  imgBtn: { display: 'block', width: '100%', padding: 0, border: 0, background: 'transparent', cursor: 'zoom-in' } as const,
  img: { display: 'block', width: '100%', aspectRatio: '4 / 3', objectFit: 'cover' as const, background: C.surfaceAlt } as const,
  small: { padding: '7px 10px', fontSize: 13 } as const,
  bar: { position: 'sticky' as const, bottom: 0, padding: '14px 0', background: C.page1 } as const,
  zoom: { position: 'fixed' as const, inset: 0, background: 'rgba(11,20,30,.92)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, zIndex: 50 } as const,
  x: { position: 'absolute' as const, top: 12, right: 12, width: 44, height: 44, border: 0, borderRadius: 999, background: C.white, color: C.navy, fontSize: 24, cursor: 'pointer' } as const,
};
