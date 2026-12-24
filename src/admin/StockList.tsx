import { useEffect, useState } from 'react';
import type { AdminRepo, WorkOrderSummary } from './repo';
import { cargoText } from '../domain/viewer';
import { shortDate } from '../domain/cut';
import { isPendingNo } from '../domain/workKind';
import { Badge, Button, EmptyState, Skeleton, inputStyle } from '../ui/kit';
import { useT } from './i18n';

const localYmd = (iso: string) => { const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/** 入荷日を1日目として数える。 */
export function storedDays(arrivedAt: string, now = new Date()): number {
  const a = new Date(arrivedAt);
  return Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() - new Date(a.getFullYear(), a.getMonth(), a.getDate()).getTime()) / 86400000) + 1;
}

export function stockCsv(rows: WorkOrderSummary[]): string {
  // 先頭が = + - @ の値は表計算ソフトで式として実行されるため、文字として扱わせる。
  const q = (v: string | number | null | undefined) => { const s = String(v ?? ''); return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`; };
  return [['置き場', '番号', '参照番号', '業務', '取引先', '品名', '個数', '単位', '入荷日', '保管日数', '出荷の予定', '異常'], ...rows.map((s) => [
    s.progress.place, s.containerNo, s.order.bookingNo, s.flow.label, s.customerName, s.order.cargoName, s.order.cargoQty, s.order.cargoUnit,
    s.progress.arrivedAt && localYmd(s.progress.arrivedAt), s.progress.arrivedAt && storedDays(s.progress.arrivedAt), s.order.cutDate, s.progress.ngCount + s.damageCount,
  ])].map((r) => r.map(q).join(',')).join('\r\n');
}
function saveCsv(rows: WorkOrderSummary[]) {
  const url = URL.createObjectURL(new Blob(['\ufeff' + stockCsv(rows)], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a'); a.href = url; a.download = `stock-${localYmd(new Date().toISOString())}.csv`; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** 入荷検品が済み、まだ出ていない貨物。置き場と保管日数を見る。 */
export function StockList({ repo, onSelect }: { repo: AdminRepo; onSelect: (id: string) => void }) {
  const t = useT();
  const [rows, setRows] = useState<WorkOrderSummary[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [q, setQ] = useState('');
  const load = () => { setFailed(false); repo.listWorkOrderSummaries().then((r) => setRows(r.filter((s) => s.progress.inStock))).catch(() => setFailed(true)); };
  useEffect(load, [repo]);
  if (failed) return <EmptyState title={t.review.loadErr} action={<Button onClick={load}>{t.review.retry}</Button>} />;
  if (!rows) return <Skeleton height={160} />;
  if (!rows.length) return <EmptyState title="保管中の貨物はありません" hint="入荷検品が済むと、出荷するまでここに並びます。" />;
  const term = q.trim().toLowerCase();
  const shown = rows.filter((s) => !term || [s.progress.place, s.containerNo, s.order.bookingNo, s.customerName, s.order.cargoName].join(' ').toLowerCase().includes(term))
    .sort((a, b) => (a.progress.arrivedAt ?? '').localeCompare(b.progress.arrivedAt ?? ''));
  return (
    <>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="置き場・番号・取引先・品名で検索" aria-label="保管中の貨物を検索" style={{ ...inputStyle, maxWidth: 320 }} />
      <Button variant="ghost" onClick={() => saveCsv(shown)}>CSV で保存</Button>
      </div>
      <div style={{ overflowX: 'auto' }}>
        <table className="wb-table">
          <thead><tr><th>置き場</th><th>番号</th><th>取引先</th><th>貨物</th><th>入荷日</th><th>保管日数</th><th>出荷の予定</th><th>検品</th></tr></thead>
          <tbody>{shown.map((s) => (
            <tr key={s.order.id}>
              <td><b>{s.progress.place ?? '未入力'}</b></td>
              <td><button type="button" className="wb-open" onClick={() => onSelect(s.order.id)}>{isPendingNo(s.containerNo) ? s.order.bookingNo || s.containerNo : s.containerNo}</button><div className="wb-sub">{s.flow.label}</div></td>
              <td>{s.customerName}</td>
              <td>{cargoText(s.order) ?? '—'}</td>
              <td style={{ whiteSpace: 'nowrap' }}>{s.progress.arrivedAt ? shortDate(localYmd(s.progress.arrivedAt)) : '—'}</td>
              <td style={{ whiteSpace: 'nowrap' }}>{s.progress.arrivedAt ? `${storedDays(s.progress.arrivedAt)}日目` : '—'}</td>
              <td style={{ whiteSpace: 'nowrap' }}>{s.order.cutDate ? <>{shortDate(s.order.cutDate)}<div className="wb-sub">{s.flow.deadline}</div></> : '—'}</td>
              <td>{s.progress.ngCount + s.damageCount > 0 ? <Badge tone="negative" style={{ whiteSpace: 'nowrap' }}>異常 {s.progress.ngCount + s.damageCount}</Badge> : '問題なし'}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </>
  );
}
