import type { CheckResult } from '../domain/flows';
import { C } from './tokens';

/** 撮影日時。端末の時刻であることは変わらないが、いつ撮ったかを写真ごとに示す。 */
export function takenAt(iso: string): string {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}/${p(d.getMonth() + 1)}/${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function CheckTable({ rows, showStage }: { rows: CheckResult[]; showStage?: boolean }) {
  if (!rows.length) return null;
  return (
    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13.5, marginBottom: 12, background: C.white, border: `1px solid ${C.line}` }}>
      <tbody>{rows.map((r) => (
        <tr key={`${r.stage}${r.label}`} style={{ borderTop: `1px solid ${C.line}` }}>
          <th scope="row" style={{ textAlign: 'left', fontWeight: 400, color: C.text, padding: '7px 12px', width: '45%' }}>{showStage ? `${r.stage} / ` : ''}{r.label}</th>
          <td style={{ padding: '7px 12px', fontWeight: 700, color: r.ng ? C.negative : C.textStrong, overflowWrap: 'anywhere' }}>{r.value}</td>
        </tr>
      ))}</tbody>
    </table>
  );
}
