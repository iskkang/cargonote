import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { SendResult, Tile } from './useShooter';
import type { SendText } from './sendText';
import { C, FONT } from '../ui/tokens';

type Step = { k: 'idle' | 'ask' | 'end' } | { k: 'busy'; i: number; n: number } | { k: 'ok'; n: number } | { k: 'left'; n: number };

/** 送信ボタン、送る前の確認、送信中、完了、終わりの画面。 */
export function SendFlow({ tiles, send, t, missing = [], note, sample }: {
  tiles: Tile[]; send: (onStep?: (i: number, n: number) => void) => Promise<SendResult>; t: SendText;
  /** まだ撮っていないもの。送る前の確認で知らせるが、送信は止めない。 */ missing?: string[];
  /** 完了の知らせに添える文 */ note?: string | null; sample?: boolean;
}) {
  const [step, setStep] = useState<Step>({ k: 'idle' });
  const open = tiles.filter((x) => x.state !== 'sent' && x.state !== 'sending').length;

  async function run() {
    setStep({ k: 'busy', i: 1, n: open });
    const r = await send((i, n) => setStep({ k: 'busy', i, n }));
    setStep(r.left ? { k: 'left', n: r.left } : { k: 'ok', n: r.sent });
  }
  function finish() {
    setStep({ k: 'end' });
    // LINE などから開いた画面は閉じられるとは限らない。閉じなければ、終わったことが分かる画面を残す。
    if (!sample) { try { window.close(); } catch { /* 閉じられない端末 */ } }
  }

  if (step.k === 'end') return (
    <div role="dialog" aria-modal="true" aria-label={t.end} style={sx.end}>
      <Check size={64} />
      <h2 style={{ fontSize: 24, margin: '20px 0 6px' }}>{t.end}</h2>
      <p style={{ fontSize: 16, margin: 0 }}>{t.endText}</p>
      <button type="button" onClick={() => setStep({ k: 'idle' })} style={{ ...sx.btn, ...sx.sub, marginTop: 36, flex: 'none', padding: '0 24px' }}>{t.more}</button>
    </div>
  );
  return (
    <>
      <div style={{ height: 96 }} />
      <div style={sx.bar}><button type="button" disabled={!open || step.k === 'busy'} onClick={() => setStep({ k: 'ask' })} style={{ ...sx.btn, ...sx.main, width: '100%', minHeight: 58, fontSize: 19, ...(open ? {} : sx.off) }}>{open ? t.button(open) : t.none}</button></div>
      {step.k === 'ask' && (
        <Dialog label={t.ask(open)}>
          {missing.length > 0 && <div style={sx.warn}>{missing.map((m) => <div key={m}>{t.missing(m)}</div>)}</div>}
          <Row><button type="button" onClick={() => setStep({ k: 'idle' })} style={{ ...sx.btn, ...sx.sub }}>{t.no}</button><Primary onClick={run}>{t.yes}</Primary></Row>
        </Dialog>
      )}
      {step.k === 'busy' && <Dialog label={t.busy}><p style={sx.p}>{t.step(step.i, step.n)}</p><div style={sx.track}><div style={{ height: '100%', background: C.teal, width: `${Math.round(((step.i - 0.5) / step.n) * 100)}%` }} /></div></Dialog>}
      {step.k === 'ok' && <Dialog label={t.ok} icon={<Check size={48} />}><p style={sx.p}>{t.okText(step.n)}{note && <><br />{note}</>}</p><Row><Primary onClick={finish}>{t.okBtn}</Primary></Row></Dialog>}
      {step.k === 'left' && <Dialog label={t.left(step.n)}><p style={sx.p}>{t.leftText}</p><Row><button type="button" onClick={() => setStep({ k: 'idle' })} style={{ ...sx.btn, ...sx.sub }}>{t.later}</button><Primary onClick={open ? run : () => setStep({ k: 'idle' })}>{t.retry}</Primary></Row></Dialog>}
    </>
  );
}

function Dialog({ label, icon, children }: { label: string; icon?: ReactNode; children: ReactNode }) {
  return (
    <div style={sx.shade}>
      <div role="dialog" aria-modal="true" aria-label={label} style={sx.box}>
        {icon && <div style={{ textAlign: 'center', marginBottom: 12 }}>{icon}</div>}
        <h2 style={{ fontSize: 20, lineHeight: 1.45, margin: 0, textAlign: 'center' }}>{label}</h2>
        {children}
      </div>
    </div>
  );
}
const Row = ({ children }: { children: ReactNode }) => <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>{children}</div>;
function Primary({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => { ref.current?.focus(); }, []);
  return <button ref={ref} type="button" onClick={onClick} style={{ ...sx.btn, ...sx.main }}>{children}</button>;
}
function Check({ size }: { size: number }) {
  return <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="23" fill={C.teal} /><path d="M14 25l7 7 13-15" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

const sx = {
  bar: { position: 'fixed' as const, left: 0, right: 0, bottom: 0, zIndex: 20, maxWidth: 480, boxSizing: 'border-box' as const, margin: '0 auto', padding: '10px 16px calc(12px + env(safe-area-inset-bottom))', background: C.white, borderTop: `1px solid ${C.line}` } as const,
  btn: { flex: 1, minHeight: 54, border: '1px solid transparent', borderRadius: 4, fontFamily: FONT.sans, fontSize: 16, fontWeight: 700, cursor: 'pointer' } as const,
  main: { background: C.navy, color: C.white } as const,
  sub: { background: C.white, color: C.textStrong, borderColor: C.lineStrong } as const,
  off: { background: C.surfaceAlt, color: C.text, cursor: 'default', fontSize: 15 } as const,
  shade: { position: 'fixed' as const, inset: 0, zIndex: 40, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, background: 'rgba(15,27,38,.55)' } as const,
  box: { width: '100%', maxWidth: 380, boxSizing: 'border-box' as const, padding: '26px 20px 20px', borderRadius: 6, background: C.white, color: C.textStrong, fontFamily: FONT.sans } as const,
  p: { margin: '10px 0 0', fontSize: 15, lineHeight: 1.6, textAlign: 'center' as const } as const,
  warn: { marginTop: 14, padding: '10px 12px', background: C.cautionTint, fontSize: 14, lineHeight: 1.6 } as const,
  track: { height: 8, marginTop: 18, borderRadius: 4, overflow: 'hidden', background: C.surfaceAlt } as const,
  end: { position: 'fixed' as const, inset: 0, zIndex: 50, display: 'flex', flexDirection: 'column' as const, alignItems: 'center', justifyContent: 'center', padding: 24, textAlign: 'center' as const, background: C.white, color: C.textStrong, fontFamily: FONT.sans } as const,
};
