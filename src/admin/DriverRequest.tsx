import { useEffect, useRef, useState } from 'react';
import type { AdminRepo } from './repo';
import { buildDriverRequest, type RequestInput } from '../domain/requestText';
import type { PodSummary } from '../domain/pod';
import { langOfPlace } from '../domain/placeLang';
import { DRIVER_LANGS, DRIVER_TEXT, type DriverLang } from '../worker/driverText';
import { RequestMessage } from '../ui/RequestMessage';
import { Button, Field, Select, inputStyle } from '../ui/kit';
import { C } from '../ui/tokens';

/** 配送ドライバーへ送るリンク。到着地の住所から国を読み取り、文面と画面の言語を合わせる。 */
export function DriverRequest({ repo, orderId, info, place: saved = null, needCmr: cmr0 = false, docsDue: due0 = null, pod, redo = false, onPlace }: {
  repo: AdminRepo; orderId: string; info: Omit<RequestInput, 'link'>; place?: string | null; needCmr?: boolean; docsDue?: string | null; pod?: PodSummary; /** 撮り直しの文面で開く */ redo?: boolean; onPlace?: () => void;
}) {
  const [token, setToken] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [place, setPlace] = useState(saved ?? '');
  const [saveFailed, setSaveFailed] = useState(false);
  const [picked, setPicked] = useState<DriverLang | null>(null);
  const last = useRef(saved ?? '');
  const [needCmr, setNeedCmr] = useState(cmr0);
  const [due, setDue] = useState(due0 ?? '');
  const [docsFailed, setDocsFailed] = useState(false);
  const [kind, setKind] = useState<'ask' | 'late' | 'redo'>(redo ? 'redo' : 'ask');
  const missing = pod ? (['doc', 'cmr'] as const).filter((k) => (k === 'cmr' ? needCmr && (!pod.cmr || pod.missing.includes('cmr')) : pod.missing.includes('doc'))) : [];
  const issue = () => { setFailed(false); repo.ensureDriverToken(orderId).then(setToken).catch(() => setFailed(true)); };
  useEffect(issue, [repo, orderId]);
  const found = langOfPlace(place);
  const lang = picked ?? found ?? 'ja';

  async function savePlace() {
    const v = place.trim();
    if (v === last.current) return;
    try { await repo.setDeliveryPlace(orderId, v || null); last.current = v; setSaveFailed(false); onPlace?.(); }
    catch { setSaveFailed(true); }
  }

  async function saveDocs(input: { needCmr?: boolean; docsDue?: string | null }) {
    try { await repo.setDocs(orderId, input); setDocsFailed(false); onPlace?.(); }
    catch { setDocsFailed(true); if (input.needCmr !== undefined) setNeedCmr(!input.needCmr); }
  }

  if (failed) return <div role="alert" style={{ fontSize: 14, color: C.negative }}><p style={{ marginTop: 0 }}>リンクを発行できませんでした。</p><Button variant="ghost" onClick={issue}>もう一度試す</Button></div>;
  if (!token) return <div style={{ fontSize: 13, color: C.text }}>リンクを発行しています…</div>;
  const link = `${location.origin}/d/${token}?lang=${lang}`;
  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0 16px' }}>
        <Field label="到着地の住所(任意)"><input style={inputStyle} value={place} maxLength={300} placeholder="国名か都市名を入れると言語が決まります" onChange={(e) => { setPlace(e.target.value); setPicked(null); }} onBlur={savePlace} /></Field>
        <Field label="ドライバーの言語"><Select value={lang} onChange={(v) => setPicked(v as DriverLang)} ariaLabel="ドライバーの言語" options={DRIVER_LANGS.map((l) => ({ value: l.code, label: l.name }))} /></Field>
        <Field label="書類の期限"><input type="date" style={inputStyle} value={due} onChange={(e) => { setDue(e.target.value); void saveDocs({ docsDue: e.target.value || null }); }} /></Field>
      </div>
      <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 14, margin: '0 0 12px', cursor: 'pointer' }}>
        <input type="checkbox" checked={needCmr} onChange={(e) => { setNeedCmr(e.target.checked); void saveDocs({ needCmr: e.target.checked }); }} style={{ width: 18, height: 18, accentColor: C.teal }} />
        CMR(国際道路貨物運送状)も回収する
      </label>
      {docsFailed && <div role="alert" style={{ fontSize: 13, color: C.negative, marginBottom: 10 }}>書類の設定を保存できませんでした。もう一度お試しください。</div>}
      {saveFailed && <div role="alert" style={{ fontSize: 13, color: C.negative, marginBottom: 10 }}>住所を保存できませんでした。文面には入っています。</div>}
      {place.trim() && !found && !picked && <div style={{ fontSize: 13, color: C.caution, marginBottom: 10 }}>国を読み取れませんでした。言語を選んでください。</div>}
      <p style={{ margin: '0 0 10px', fontSize: 13, color: C.text }}>荷物とサイン済みの{needCmr ? '受領書、CMR' : '受領書'}を撮るだけの画面が、この言語で開きます。ドライバーが自分で変えることもできます。発行から30日使え、レポートの発行後も写真を受け取れます。メールなどで届いた書類の写真も、このリンクをパソコンで開けば登録できます。</p>
      {missing.length > 0 && <div role="group" aria-label="文面の種類" style={{ display: 'flex', gap: 6, marginBottom: 10 }}>{([['ask', '撮影の依頼'], ['late', '書類の催促'], ['redo', '撮り直しの依頼']] as const).map(([v, l]) => <Button key={l} variant="ghost" aria-pressed={kind === v} onClick={() => setKind(v)} style={{ padding: '8px 12px', fontSize: 13, ...(kind === v ? { background: C.navy, color: C.white, borderColor: C.navy } : {}) }}>{l}</Button>)}</div>}
      <RequestMessage key={`${lang}|${place}|${needCmr}|${kind}`} text={buildDriverRequest({ ...info, link, place: place.trim() || null, needCmr, late: kind === 'ask' ? [] : missing, redo: kind === 'redo' }, lang)} subject={`${DRIVER_TEXT[lang].msg[!missing.length || kind === 'ask' ? 'subject' : kind]} ${info.nos[0] ?? ''}`} url={link} testId="driver-link" lang={lang} />
    </div>
  );
}
