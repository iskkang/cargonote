import { useEffect, useState } from 'react';
import { Button, inputStyle } from './kit';

/** 依頼文・確認文。その場で直してからコピーかメールで送る。自動送信はしない。 */
export function RequestMessage({ text, subject, email }: { text: string; subject: string; email?: string | null }) {
  const [body, setBody] = useState(text);
  const [note, setNote] = useState('');
  useEffect(() => { setBody(text); setNote(''); }, [text]);
  async function copy() {
    try { await navigator.clipboard.writeText(body); setNote('文面をコピーしました。'); }
    catch { setNote('コピーできませんでした。文面を選択してコピーしてください。'); }
  }
  return (
    <div>
      <textarea aria-label="送信する文面" data-testid="request-text" value={body} onChange={(e) => setBody(e.target.value)} rows={Math.min(24, body.split('\n').length + 1)}
        style={{ ...inputStyle, fontSize: 14, lineHeight: 1.7, resize: 'vertical' }} />
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 8, flexWrap: 'wrap' }}>
        <Button onClick={copy}>文面をコピー</Button>
        <a href={`mailto:${email ?? ''}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replace(/\n/g, '\r\n'))}`} className="cn-btn cn-btn-ghost"
          style={{ fontSize: 13.5, fontWeight: 700, color: '#17212B', border: '1px solid #AEB8C1', borderRadius: 4, padding: '9px 16px', textDecoration: 'none', background: '#fff' }}>メールソフトで開く</a>
        <span role="status" style={{ fontSize: 13 }}>{note}</span>
      </div>
    </div>
  );
}
