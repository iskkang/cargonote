import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { C, R, SH, FONT } from './tokens';

type Tone = 'positive' | 'caution' | 'negative' | 'neutral';
const TONE: Record<Tone, { fg: string; bg: string }> = {
  positive: { fg: C.positive, bg: C.positiveTint },
  caution: { fg: C.caution, bg: C.cautionTint },
  negative: { fg: C.negative, bg: C.negativeTint },
  neutral: { fg: C.text, bg: C.surfaceAlt },
};

export function PageShell({ children, tone = 'light', style }: { children: ReactNode; tone?: 'light' | 'dark'; style?: CSSProperties }) {
  const light = tone === 'light';
  return (
    <main style={{
      minHeight: '100vh',
      background: light ? C.page1 : C.navy,
      color: light ? C.textStrong : C.onDark,
      fontFamily: FONT.sans, ...style,
    }}>{children}</main>
  );
}

export function Brand({ tagline, dark }: { tagline?: string; dark?: boolean }) {
  return (
    <div style={{ display: 'inline-flex', flexDirection: 'column', gap: 6 }}>
      <img
        src="/concheck_primary_logo_no_korean_transparent.png"
        alt="ConCheck"
        style={{
          height: 30, width: 'auto', display: 'block', alignSelf: 'flex-start',
          ...(dark ? { background: C.white, borderRadius: 4, padding: '5px 9px', boxShadow: '0 2px 8px rgba(15,27,38,.28)' } : null),
        }}
      />
      {tagline && <span style={{ fontFamily: FONT.sans, fontSize: 11, color: dark ? C.onDarkDim : C.text }}>{tagline}</span>}
    </div>
  );
}

/** 日本語のトップページ用のロゴ。太く角ばった斜体の文字は、このロゴのために描いたもの。海外の方も開く画面では英字の Brand を使う。 */
export function BrandKana() {
  return (
    <span role="img" aria-label="コンチェック" style={{ display: 'inline-flex', alignItems: 'center', gap: 9 }}>
      <img src="/concheck_mark.png" alt="" style={{ height: 28, width: 'auto', display: 'block' }} />
      <svg viewBox="12.3 0 600.7 128" height="35" aria-hidden="true" style={{ display: 'block' }}>
        <path fill={C.navy} d="M45.4 2L127.4 2L123.2 20L41.2 20zM106.4 2L127.4 2L108 86L87 86zM26.2 68L112.2 68L108 86L22 86zM142.4 2L177.2 16L172.3 37L137.5 23zM127.2 68L150.2 68L209 8L235 8L159 86L123 86z" />
        <path fill={C.teal} d="M255.3 11L329.9 0L325.7 18L251.2 29zM237.5 36L335.5 36L331.6 53L233.6 53zM284.6 14L305.6 14L295 60L271 86L244 86L275.4 54zM348.5 32L412.5 32L409 47L345 47zM371.5 32L390.5 32L378 86L359 86zM334.5 71L408.5 71L405 86L331 86zM424 34L441 34L443.2 55L426.2 55zM452.7 31L469.7 31L471.8 52L454.8 52zM484.7 31L504.7 31L490.5 62L455 86L426 86L473.2 55zM549.9 0L572.9 0L532.8 48L509.8 48zM557 8L613 8L609.1 25L553.1 25zM591 8L613 8L593.1 51L548 86L519 86L572.5 45z" />
        <path fill={C.navy} d="M18.5 101L54.5 101L52.8 108.5L16.8 108.5zM18.5 101L27.5 101L21.3 128L12.3 128zM14.0 120.5L50.0 120.5L48.3 128L12.3 128zM98.3 101L134.3 101L132.6 108.5L96.6 108.5zM98.3 101L107.3 101L101.1 128L92.1 128zM125.3 101L134.3 101L128.1 128L119.1 128zM93.8 120.5L129.8 120.5L128.1 128L92.1 128zM178.1 101L187.1 101L180.9 128L171.9 128zM205.1 101L214.1 101L207.9 128L198.9 128zM178.1 101L188.1 101L207.9 128L197.9 128zM257.9 101L293.9 101L292.1 108.5L256.1 108.5zM257.9 101L266.9 101L260.6 128L251.6 128zM253.4 120.5L289.4 120.5L287.6 128L251.6 128zM337.7 101L346.7 101L340.4 128L331.4 128zM364.7 101L373.7 101L367.4 128L358.4 128zM335.4 110.75L371.4 110.75L369.7 118.25L333.7 118.25zM417.4 101L426.4 101L420.2 128L411.2 128zM417.4 101L453.4 101L451.7 108.5L415.7 108.5zM415.2 110.75L447.2 110.75L445.5 118.25L413.5 118.25zM412.9 120.5L448.9 120.5L447.2 128L411.2 128zM497.2 101L533.2 101L531.5 108.5L495.5 108.5zM497.2 101L506.2 101L500.0 128L491.0 128zM492.7 120.5L528.7 120.5L527.0 128L491.0 128zM577.0 101L586.0 101L579.8 128L570.8 128zM601.0 101L613.0 101L590.4 116.5L582.4 116.5L583.1 113.5zM586.6 111.5L594.6 111.5L606.8 128L594.8 128z" />
      </svg>
    </span>
  );
}

export function Card({ children, dark, style }: { children: ReactNode; dark?: boolean; style?: CSSProperties }) {
  return (
    <section style={{
      background: dark ? C.navy : C.white,
      color: dark ? C.onDark : C.textStrong,
      border: dark ? 'none' : `1px solid ${C.line}`,
      borderRadius: R.xl, boxShadow: dark ? SH.dark : SH.card, padding: 20, ...style,
    }}>{children}</section>
  );
}

export function Button({ children, variant = 'primary', type = 'button', disabled, onClick, style }:
  { children: ReactNode; variant?: 'primary' | 'ghost'; type?: 'button' | 'submit'; disabled?: boolean; onClick?: () => void; style?: CSSProperties }) {
  const base: CSSProperties = { fontFamily: FONT.sans, fontWeight: 700, borderRadius: R.md, padding: '9px 16px', cursor: disabled ? 'default' : 'pointer', opacity: disabled ? 0.6 : 1, border: 0 };
  const skin: CSSProperties = variant === 'primary'
    ? { background: C.teal, color: C.white, boxShadow: SH.primary }
    : { background: C.white, color: C.textStrong, border: `1px solid ${C.lineStrong}` };
  return <button type={type} disabled={disabled} onClick={onClick} className={`cn-btn cn-btn-${variant}`} style={{ ...base, ...skin, ...style }}>{children}</button>;
}

export function Select({ value, onChange, options, ariaLabel }:
  { value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; ariaLabel?: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [open]);
  const current = options.find((o) => o.value === value);
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button type="button" aria-label={ariaLabel} aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((o) => !o)}
        style={{ ...inputStyle, display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', textAlign: 'left' }}>
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{current?.label ?? ''}</span>
        <span style={{ color: C.muted, marginLeft: 8, fontSize: 11 }}>▾</span>
      </button>
      {open && (
        <ul role="listbox" style={selMenu}>
          {options.map((o) => (
            <li key={o.value} role="option" aria-selected={o.value === value}
              onClick={() => { onChange(o.value); setOpen(false); }}
              style={{ ...selItem, ...(o.value === value ? selItemActive : {}) }}>{o.label}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function Skeleton({ height = 16, width = '100%', style }: { height?: number | string; width?: number | string; style?: CSSProperties }) {
  return <div className="cn-skel" style={{ height, width, borderRadius: 4, ...style }} />;
}

export function Badge({ children, tone = 'neutral', style }: { children: ReactNode; tone?: Tone; style?: CSSProperties }) {
  const t = TONE[tone];
  return <span style={{ display: 'inline-flex', alignItems: 'center', fontSize: 12, fontWeight: 700, color: t.fg, background: t.bg, borderRadius: R.pill, padding: '3px 8px', ...style }}>{children}</span>;
}

export function Chip({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return <span style={{ fontSize: 11, fontWeight: 700, color: C.text, background: C.surfaceAlt, borderRadius: 6, padding: '5px 9px', fontFamily: FONT.sans, ...style }}>{children}</span>;
}

export function EmptyState({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) {
  return (
    <div style={{ textAlign: 'center', padding: '48px 20px', color: C.text }}>
      <div style={{ width: 44, height: 44, margin: '0 auto 14px', borderRadius: 4, background: C.surfaceAlt, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ width: 18, height: 18, border: `2.4px solid ${C.muted}`, borderRadius: 4 }} />
      </div>
      <div style={{ fontSize: 15, fontWeight: 700, color: C.textStrong }}>{title}</div>
      {hint && <div style={{ fontSize: 13, marginTop: 6 }}>{hint}</div>}
      {action && <div style={{ marginTop: 16 }}>{action}</div>}
    </div>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label style={{ display: 'block', marginBottom: 12 }}>
      <span style={{ display: 'block', fontSize: 13, fontWeight: 700, color: C.text, marginBottom: 6 }}>{label}</span>
      {children}
    </label>
  );
}

export const inputStyle: CSSProperties = {
  width: '100%', boxSizing: 'border-box', padding: '9px 11px', borderRadius: R.md,
  border: `1px solid ${C.lineStrong}`, background: C.white, color: C.textStrong, fontSize: 15, fontFamily: FONT.sans,
};

const selMenu: CSSProperties = {
  position: 'absolute', top: 'calc(100% + 4px)', left: 0, right: 0, zIndex: 30, listStyle: 'none', margin: 0, padding: 4,
  background: C.white, border: `1px solid ${C.line}`, borderRadius: R.md, boxShadow: SH.hover, maxHeight: 240, overflowY: 'auto',
};
const selItem: CSSProperties = { padding: '9px 11px', borderRadius: 4, fontSize: 14, color: C.textStrong, fontFamily: FONT.sans, cursor: 'pointer' };
const selItemActive: CSSProperties = { background: C.tealTint, color: C.tealStrong, fontWeight: 700 };
