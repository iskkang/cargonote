import type { CheckSummary } from './repo';
import { C } from '../ui/tokens';

/** 乙仲の確認の進み具合。写真は見せず、枚数と理由だけを出す。 */
export function CheckStatus({ check }: { check: CheckSummary }) {
  const c = check;
  return (
    <div data-testid="check-status" style={{ marginTop: 18, paddingTop: 14, borderTop: `1px solid ${C.line}`, fontSize: 13, lineHeight: 1.7 }}>
      <div style={{ fontWeight: 700, fontSize: 14 }}>乙仲の確認</div>
      {!c.opened && <div style={{ color: C.text }}>まだ開かれていません。</div>}
      {c.pending > 0 && <div style={{ color: C.caution, fontWeight: 700 }}>確認待ちの写真 {c.pending}枚</div>}
      {c.opened && <div>送られた写真 {c.sent}枚</div>}
      {c.excluded > 0 && <>
        <div>送られなかった写真 {c.excluded}枚({c.reasons.map((r) => `${r.reason} ${r.n}枚`).join('、')})</div>
        {c.excludedDamage > 0 && <div style={{ color: C.negative, fontWeight: 700 }}>うち、傷んだ箇所の写真が {c.excludedDamage}枚あります。乙仲へご確認ください。</div>}
      </>}
    </div>
  );
}
