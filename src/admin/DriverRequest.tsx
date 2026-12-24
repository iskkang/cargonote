import { useEffect, useRef, useState } from 'react';
import type { AdminRepo } from './repo';
import { buildDriverRequest, type RequestInput } from '../domain/requestText';
import { langOfPlace } from '../domain/placeLang';
import { DRIVER_LANGS, DRIVER_TEXT, type DriverLang } from '../worker/driverText';
import { RequestMessage } from '../ui/RequestMessage';
import { Button, Field, Select, inputStyle } from '../ui/kit';
import { C } from '../ui/tokens';

/** 配送ドライバーへ送るリンク。到着地の住所から国を読み取り、文面と画面の言語を合わせる。 */
export function DriverRequest({ repo, orderId, info, place: saved = null, onPlace }: {
  repo: AdminRepo; orderId: string; info: Omit<RequestInput, 'link'>; place?: string | null; onPlace?: () => void;
}) {
  const [token, setToken] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [place, setPlace] = useState(saved ?? '');
  const [saveFailed, setSaveFailed] = useState(false);
  const [picked, setPicked] = useState<DriverLang | null>(null);
  const last = useRef(saved ?? '');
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

  if (failed) return <div role="alert" style={{ fontSize: 14, color: C.negative }}><p style={{ marginTop: 0 }}>リンクを発行できませんでした。</p><Button variant="ghost" onClick={issue}>もう一度試す</Button></div>;
  if (!token) return <div style={{ fontSize: 13, color: C.text }}>リンクを発行しています…</div>;
  const link = `${location.origin}/d/${token}?lang=${lang}`;
  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0 16px' }}>
        <Field label="到着地の住所(任意)"><input style={inputStyle} value={place} maxLength={300} placeholder="国名か都市名を入れると言語が決まります" onChange={(e) => { setPlace(e.target.value); setPicked(null); }} onBlur={savePlace} /></Field>
        <Field label="ドライバーの言語"><Select value={lang} onChange={(v) => setPicked(v as DriverLang)} ariaLabel="ドライバーの言語" options={DRIVER_LANGS.map((l) => ({ value: l.code, label: l.name }))} /></Field>
      </div>
      {saveFailed && <div role="alert" style={{ fontSize: 13, color: C.negative, marginBottom: 10 }}>住所を保存できませんでした。文面には入っています。</div>}
      {place.trim() && !found && !picked && <div style={{ fontSize: 13, color: C.caution, marginBottom: 10 }}>国を読み取れませんでした。言語を選んでください。</div>}
      <p style={{ margin: '0 0 10px', fontSize: 13, color: C.text }}>荷物とサイン済みの受領書を撮るだけの画面が、この言語で開きます。ドライバーが自分で変えることもできます。発行から30日使え、レポートの発行後も写真を受け取れます。</p>
      <RequestMessage key={`${lang}|${place}`} text={buildDriverRequest({ ...info, link, place: place.trim() || null }, lang)} subject={`${DRIVER_TEXT[lang].msg.subject} ${info.nos[0] ?? ''}`} url={link} testId="driver-link" lang={lang} />
    </div>
  );
}
