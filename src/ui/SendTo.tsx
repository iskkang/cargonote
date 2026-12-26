import type { ReactNode } from 'react';
import { C, FONT } from './tokens';

export type Receiver = 'worker' | 'checker' | 'driver' | 'customer';
const WHO: { key: Receiver; label: string; sub: string }[] = [
  { key: 'worker', label: '作業者へ送る', sub: '出発地・倉庫で、貨物を撮ってもらう' },
  { key: 'checker', label: '乙仲に確認してもらう', sub: '現場の写真を乙仲が選び、送ったものだけを受け取る' },
  { key: 'driver', label: 'ドライバーへ送る', sub: '到着地で、荷物とサイン済みの受領書を撮ってもらう' },
  { key: 'customer', label: '荷受人・お客様へ写真を送る', sub: '倉庫や梱包の写真を、途中でもリンクで見てもらう' },
];

/** 送る相手を選ぶ。相手ごとに開く画面が違う。 */
export function SendTo({ value, onChange, show = ['worker', 'checker', 'driver'] }: { value: Receiver | null; onChange: (r: Receiver) => void; show?: Receiver[] }): ReactNode {
  return (
    <div role="group" aria-label="リンクを送る相手" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 8 }}>
      {WHO.filter((w) => show.includes(w.key)).map((w) => (
        <button key={w.key} type="button" aria-pressed={value === w.key} onClick={() => onChange(w.key)}
          style={{ textAlign: 'left', padding: '12px 14px', borderRadius: 4, cursor: 'pointer', fontFamily: FONT.sans, border: `1px solid ${value === w.key ? C.navy : C.lineStrong}`, background: value === w.key ? C.navy : C.white, color: value === w.key ? C.white : C.textStrong }}>
          <b style={{ fontSize: 15 }}>{w.label}</b><span style={{ display: 'block', fontSize: 12.5, marginTop: 2, color: value === w.key ? C.white : C.text }}>{w.sub}</span>
        </button>
      ))}
    </div>
  );
}
