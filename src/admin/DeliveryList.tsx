import { useEffect, useState } from 'react';
import type { AdminRepo, WorkOrderSummary } from './repo';
import { isPendingNo } from '../domain/workKind';
import { DOC_NAME, daysLate } from '../domain/pod';
import { shortDate } from '../domain/cut';
import { cargoText } from '../domain/viewer';
import { takenAt } from '../ui/CheckTable';
import { Badge, Button, EmptyState, Skeleton } from '../ui/kit';
import { useT } from './i18n';
import { C } from '../ui/tokens';

export const isDelivery = (s: WorkOrderSummary) => s.driverLink || s.flow.key === 'delivery' || s.pod.cargo + s.pod.doc + s.pod.cmr + s.pod.ng > 0;
/** 届いた書類の中身を、まだ確認していない配達。 */
export const uncheckedDeliveries = (rows: WorkOrderSummary[]) => rows.filter((s) => s.pod.unchecked.length > 0);
/** 書類の期限を過ぎた配達。 */
export const lateDeliveries = (rows: WorkOrderSummary[]) => rows.filter((s) => isDelivery(s) && daysLate(s.order, s.pod) > 0);

/** ドライバーに頼んだ配達の一覧。期限を過ぎた書類、確認が必要な書類、まだ届いていない書類の順に並べる。 */
export function DeliveryList({ repo, onSelect }: { repo: AdminRepo; onSelect: (id: string) => void }) {
  const t = useT();
  const [rows, setRows] = useState<WorkOrderSummary[] | null>(null);
  const [failed, setFailed] = useState(false);
  const load = () => { repo.listWorkOrderSummaries().then((r) => { setRows(r.filter(isDelivery)); setFailed(false); }).catch(() => setFailed(true)); };
  useEffect(() => { load(); const id = setInterval(() => { if (document.visibilityState === 'visible') load(); }, 60000); return () => clearInterval(id); }, [repo]);
  if (failed && !rows) return <EmptyState title={t.review.loadErr} action={<Button onClick={load}>{t.review.retry}</Button>} />;
  if (!rows) return <Skeleton height={120} />;
  if (!rows.length) return <EmptyState title="配達の依頼はまだありません" hint="作業を開いて「ドライバーへ送る」を押すか、作業の登録で「配送のみ」を選んでください。" />;
  const late = lateDeliveries(rows).length;
  const sorted = [...rows].sort((a, b) => daysLate(b.order, b.pod) - daysLate(a.order, a.pod) || Math.min(b.pod.unchecked.length, 1) - Math.min(a.pod.unchecked.length, 1) || Number(a.pod.complete) - Number(b.pod.complete) || (a.pod.complete ? (b.pod.at ?? '').localeCompare(a.pod.at ?? '') : (a.order.docsDue ?? a.order.cutDate ?? '9').localeCompare(b.order.docsDue ?? b.order.cutDate ?? '9')));
  const wait = rows.filter((r) => !r.pod.complete).length;
  return (
    <div>
      <p style={{ margin: '0 0 12px', fontSize: 14 }}>{late > 0 && <b style={{ color: C.negative }}>期限を過ぎた書類 {late}件、</b>}{uncheckedDeliveries(rows).length > 0 && <b style={{ color: C.caution }}>確認が必要 {uncheckedDeliveries(rows).length}件、</b>}未完了 <b>{wait}件</b>、受領済み <b>{rows.length - wait}件</b></p>
      <div style={{ overflowX: 'auto' }}>
        <table className="wb-table">
          <thead><tr><th>番号</th><th>取引先</th><th>貨物</th><th>荷物の写真</th><th>受領書(POD)</th><th>CMR</th><th>書類の期限</th><th>状態</th></tr></thead>
          <tbody>
            {sorted.map((s) => (
              <tr key={s.order.id} data-testid="delivery-row">
                <td><button type="button" className="wb-open" onClick={() => onSelect(s.order.id)}>{isPendingNo(s.containerNo) && s.order.bookingNo ? s.order.bookingNo : s.containerNo}</button><div className="wb-sub">{s.order.deliveryPlace || s.flow.label}</div></td>
                <td>{s.customerName}</td>
                <td>{cargoText(s.order) ?? <span style={{ color: C.muted }}>—</span>}</td>
                <td>{s.pod.cargo ? `${s.pod.cargo}枚` : <span style={{ color: C.muted }}>まだ</span>}</td>
                <td>{s.pod.doc ? <>{s.pod.doc}枚{s.pod.at && <div className="wb-sub">{takenAt(s.pod.at)}</div>}</> : <span style={{ color: C.muted }}>まだ</span>}</td>
                <td>{s.pod.cmr ? `${s.pod.cmr}枚` : <span style={{ color: C.muted }}>{s.order.needCmr ? 'まだ' : '不要'}</span>}</td>
                <td>{s.order.docsDue ? shortDate(s.order.docsDue) : <span style={{ color: C.muted }}>未設定</span>}</td>
                <td><span style={{ display: 'inline-flex', gap: 4, flexWrap: 'wrap' }}><Badge tone={s.pod.complete ? 'positive' : daysLate(s.order, s.pod) ? 'negative' : 'caution'} style={{ whiteSpace: 'nowrap' }}>{s.pod.complete ? '受領済み' : daysLate(s.order, s.pod) ? `${daysLate(s.order, s.pod)}日超過` : s.pod.unchecked.length ? `${s.pod.unchecked.map((k) => DOC_NAME[k].replace('(POD)', '')).join('・')}の確認が必要` : s.pod.missing.length ? `${s.pod.missing.map((k) => DOC_NAME[k].replace('(POD)', '')).join('・')}待ち` : '荷物の写真待ち'}</Badge>{s.pod.ng > 0 && <Badge tone="negative" style={{ whiteSpace: 'nowrap' }}>配達時の指摘</Badge>}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
