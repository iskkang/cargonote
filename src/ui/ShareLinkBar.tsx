import { useState, type ReactNode } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { gmailHref, isMobile, lineHref, mailHref, telegramHref, whatsappHref } from './share';
import { C, FONT } from './tokens';

/**
 * リンクの共有列。LINE / WhatsApp / Telegram / WeChat / メール / Gmail / QR / URL のコピー。
 * text を渡すと、開かなくても要点が分かる文面ごと送る。相手先は送る人が選ぶ(自動送信はしない)。
 */
export function ShareLinkBar({ url, title = '撮影のお願い', text, email, testId, lang = 'ja' }: { lang?: string; url: string; title?: string; text?: string; email?: string | null; testId?: string }) {
  const [qrOpen, setQrOpen] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const body = text ?? `${title}\n${url}`;
  const mobile = isMobile();
  const mail = mailHref(email ?? '', title, body, url, mobile);

  async function copy() {
    try { await navigator.clipboard.writeText(url); setNote('URL をコピーしました。'); }
    catch { setNote('コピーできませんでした。下の URL を長押ししてコピーしてください。'); }
  }

  // WeChat には外から文面を渡す公式の方法がないため、コピーして貼り付けてもらう。
  async function wechat() {
    try { await navigator.clipboard.writeText(body); setNote('文面をコピーしました。WeChat を開き、相手のトークに貼り付けてください。'); }
    catch { setNote('コピーできませんでした。文面を選択してコピーしてください。'); }
  }
  const main = (key: string) => (key === order[0] ? { background: C.teal, borderColor: C.teal, color: C.white } : {});
  // 先頭は、その言語でよく使われるもの。
  const order = lang === 'ja' ? ['line', 'whatsapp', 'telegram', 'wechat'] : lang === 'zh' ? ['wechat', 'whatsapp', 'telegram', 'line'] : ['whatsapp', 'telegram', 'wechat', 'line'];
  const item: Record<string, ReactNode> = {
    line: <a key="line" data-testid="share-line" href={lineHref(body, url, mobile)} target="_blank" rel="noreferrer" style={{ ...sx.btn, ...(order[0] === 'line' ? { background: '#06C755', borderColor: '#06C755', color: '#fff' } : {}) }}><Bubble color="currentColor" />LINE で送る</a>,
    whatsapp: <a key="whatsapp" data-testid="share-whatsapp" href={whatsappHref(body)} target="_blank" rel="noreferrer" style={{ ...sx.btn, ...main('whatsapp') }}><Bubble color="currentColor" />WhatsApp</a>,
    telegram: <a key="telegram" data-testid="share-telegram" href={telegramHref(body, url)} target="_blank" rel="noreferrer" style={{ ...sx.btn, ...main('telegram') }}><Bubble color="currentColor" />Telegram</a>,
    wechat: <button key="wechat" data-testid="share-wechat" type="button" onClick={wechat} style={{ ...sx.btn, ...main('wechat') }}><Bubble color="currentColor" />WeChat</button>,
  };
  const apps = order.map((k) => item[k]);

  return (
    <div data-testid="share-bar">
      <div style={sx.row}>
        {apps}
        <a data-testid="share-mail" href={mail.href} onClick={() => mail.short && setNote('文面が長いため、メールソフトには題名と URL だけを渡しました。全文は「文面をコピー」か Gmail をお使いください。')} style={sx.btn}><MailIcon />メールで送る</a>
        {!mobile && <a data-testid="share-gmail" href={gmailHref(email ?? '', title, body)} target="_blank" rel="noreferrer" style={sx.btn}><MailIcon />Gmail で開く</a>}
        <button data-testid="share-qr" type="button" aria-expanded={qrOpen} onClick={() => setQrOpen((v) => !v)} style={sx.btn}><QrIcon />QR コード</button>
        <button data-testid="share-copy" type="button" onClick={copy} style={sx.btn}><LinkIcon />URL をコピー</button>
      </div>
      <code data-testid={testId} style={sx.url}>{url}</code>
      {qrOpen && (
        <div data-testid="share-qr-code" style={sx.qrCard}>
          <QRCodeSVG value={url} size={180} marginSize={2} bgColor="#ffffff" fgColor={C.navy} />
          <div style={sx.qrHint}>スマートフォンのカメラで読み取ると開きます</div>
        </div>
      )}
      {note && <div role="status" style={sx.note}>{note}</div>}
    </div>
  );
}

function MailIcon() {
  return <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><rect x="2.5" y="5" width="19" height="14" rx="2" /><path d="M3 6.5l9 6.5 9-6.5" /></svg>;
}
function QrIcon() {
  return <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor"><path d="M3 3h7v7H3V3zm2 2v3h3V5H5zm9-2h7v7h-7V3zm2 2v3h3V5h-3zM3 14h7v7H3v-7zm2 2v3h3v-3H5zm9-2h3v3h-3v-3zm5 0h2v2h-2v-2zm-5 5h3v2h-3v-2zm5 0h2v2h-2v-2z" /></svg>;
}
function Bubble({ color }: { color: string }) {
  return <svg width="17" height="17" viewBox="0 0 24 24" fill={color}><path d="M12 3C6.5 3 2 6.6 2 11c0 2.5 1.5 4.7 3.8 6.1L5 21l4.3-2.2c.9.2 1.8.3 2.7.3 5.5 0 10-3.6 10-8s-4.5-8-10-8z" /></svg>;
}
function LinkIcon() {
  return <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke={C.text} strokeWidth="2" strokeLinecap="round"><path d="M10 13a5 5 0 007 0l2-2a5 5 0 00-7-7l-1 1" /><path d="M14 11a5 5 0 00-7 0l-2 2a5 5 0 007 7l1-1" /></svg>;
}

const sx = {
  row: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' as const, marginTop: 6 } as const,
  btn: { display: 'inline-flex', alignItems: 'center', gap: 7, padding: '9px 13px', minHeight: 40, boxSizing: 'border-box' as const, fontFamily: FONT.sans, fontSize: 13.5, fontWeight: 700, color: C.navy, background: C.white, border: `1px solid ${C.lineStrong}`, borderRadius: 4, cursor: 'pointer', textDecoration: 'none' } as const,
  url: { display: 'block', fontFamily: FONT.sans, fontSize: 12, color: C.text, wordBreak: 'break-all' as const, marginTop: 8 } as const,
  qrCard: { marginTop: 12, display: 'inline-flex', flexDirection: 'column' as const, alignItems: 'center', gap: 8, padding: 14, background: C.white, border: `1px solid ${C.line}`, borderRadius: 4 } as const,
  qrHint: { fontFamily: FONT.sans, fontSize: 12, color: C.text } as const,
  note: { fontFamily: FONT.sans, fontSize: 12, color: C.teal, marginTop: 8 } as const,
};
