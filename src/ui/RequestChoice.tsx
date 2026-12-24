import { useState } from 'react';
import { RequestMessage } from './RequestMessage';
import { C, FONT } from './tokens';

export type CaptureWay = 'quick' | 'guided';
export interface WayMessage { text: string; url: string }
const WAYS: { key: CaptureWay; label: string; sub: string }[] = [
  { key: 'quick', label: '撮るだけ', sub: '開いて撮り、送信を押すだけ。整理は事務所で行う' },
  { key: 'guided', label: '項目に沿って撮る', sub: '撮る箇所と検品項目を順に案内する' },
];

/** 同じ作業に二つの入口がある。送る相手に合わせて選ぶ。両方送ってもかまわない。 */
export function RequestChoice({ quick, guided, subject, email, testId }: { quick: WayMessage; guided: WayMessage; subject: string; email?: string | null; testId?: string }) {
  const [way, setWay] = useState<CaptureWay>('quick');
  const m = way === 'quick' ? quick : guided;
  return (
    <div>
      <div role="group" aria-label="撮影の方法" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 8, marginBottom: 12 }}>
        {WAYS.map((w) => (
          <button key={w.key} type="button" aria-pressed={way === w.key} onClick={() => setWay(w.key)}
            style={{ textAlign: 'left', padding: '10px 12px', borderRadius: 4, cursor: 'pointer', fontFamily: FONT.sans, color: C.textStrong, border: `1px solid ${way === w.key ? C.teal : C.lineStrong}`, background: way === w.key ? C.tealTint : C.white }}>
            <b style={{ fontSize: 15 }}>{w.label}</b><span style={{ display: 'block', fontSize: 12.5, color: C.text, marginTop: 2 }}>{w.sub}</span>
          </button>
        ))}
      </div>
      <RequestMessage text={m.text} subject={subject} email={email} url={m.url} testId={testId} />
    </div>
  );
}
