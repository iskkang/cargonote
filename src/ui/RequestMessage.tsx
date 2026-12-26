import { useEffect, useState } from 'react';
import { ShareLinkBar } from './ShareLinkBar';
import { Button, inputStyle } from './kit';

/** 送る文面。その場で直してから LINE・メールなどで送る。自動送信はしない。 */
export function RequestMessage({ text, subject, email, url, testId, lang }: { lang?: string; text: string; subject: string; email?: string | null; url: string; testId?: string }) {
  const [body, setBody] = useState(text);
  const [note, setNote] = useState('');
  useEffect(() => { setBody(text); setNote(''); }, [text]);
  async function copy() {
    try { await navigator.clipboard.writeText(body); setNote('文面をコピーしました。'); }
    catch { setNote('コピーできませんでした。文面を選択してコピーしてください。'); }
  }
  return (
    <div>
      <textarea lang={lang} aria-label="送信する文面" data-testid="request-text" value={body} onChange={(e) => setBody(e.target.value)} rows={Math.min(24, body.split('\n').length + 1)}
        style={{ ...inputStyle, fontSize: 14, lineHeight: 1.7, resize: 'vertical' }} />
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', margin: '8px 0 14px', flexWrap: 'wrap' }}>
        <Button onClick={copy}>文面をコピー</Button>
        <span role="status" style={{ fontSize: 13 }}>{note}</span>
      </div>
      <ShareLinkBar url={url} title={subject} text={body} email={email} testId={testId} lang={lang} />
    </div>
  );
}
