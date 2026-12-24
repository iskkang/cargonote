import { useState } from 'react';
import type { ViewerManifest } from '../domain/viewer';
import { buildInterim, buildNotice, buildReport } from '../domain/requestText';
import { langOfPlace } from '../domain/placeLang';
import { NOTICE, VIEW_LANGS, viewLangOf, type ViewLang } from '../viewer/terms';
import { RequestMessage } from '../ui/RequestMessage';
import { Field, Select } from '../ui/kit';

/** 荷受人・お客様へ送る文面。到着地から言語を決め、開くレポートも同じ言語にする。 */
export function CustomerMessage({ manifest, token, place, email, interim }: { manifest: ViewerManifest; token: string; place?: string | null; email?: string | null; interim?: boolean }) {
  const [picked, setPicked] = useState<ViewLang | null>(null);
  const lang = picked ?? viewLangOf(langOfPlace(place ?? ''));
  const link = `${location.origin}/v/${token}${lang === 'ja' ? '' : `?lang=${lang}`}`;
  const no = manifest.containers[0]?.containerNo ?? '';
  const text = lang === 'ja' ? (interim ? buildInterim(manifest, link) : buildReport(manifest, link)) : buildNotice(manifest, link, lang);
  return (
    <div>
      <div style={{ maxWidth: 260 }}><Field label="受け取る方の言語"><Select value={lang} onChange={(v) => setPicked(v as ViewLang)} ariaLabel="受け取る方の言語" options={VIEW_LANGS.map((l) => ({ value: l.code, label: l.name }))} /></Field></div>
      <RequestMessage key={lang} text={text} subject={`${lang === 'ja' ? (interim ? '貨物の写真' : '作業写真レポート') : NOTICE[lang].subject} ${no}`} email={email} url={link} testId="viewer-link" lang={lang} />
    </div>
  );
}
