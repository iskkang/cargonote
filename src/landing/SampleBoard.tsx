import { Badge } from '../ui/kit';
import { StageStrip } from '../ui/StageStrip';
import { cutText, isUrgent, shortDate } from '../domain/cut';
import { FLOWS, type FlowKey } from '../domain/flows';

const plus = (n: number) => {
  const d = new Date(); d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const ROWS: { cut: number; no: string; cust: string; cargo: string; flow: FlowKey; done: number; ng?: string }[] = [
  { cut: 1, no: 'AWB 000-12345675', cust: 'サンプル電子', cargo: '電子部品 / 12 CT', flow: 'export_air', done: 2 },
  { cut: 2, no: 'SAMPLE-BK-0021', cust: 'サンプル機械', cargo: '機械部品 / 8 PLT', flow: 'export_fcl', done: 1, ng: '個数違い' },
  { cut: 5, no: 'SAMPLE-BL-0107', cust: 'サンプル商事', cargo: '雑貨 / 240 CT', flow: 'import_fcl', done: 3 },
];

/** 事務所の作業一覧の例。実在の貨物ではないことを必ず表示する。 */
export function SampleBoard() {
  return (
    <>
      <p className="lp-cap"><span>事務所の作業一覧。CUT や搬入期限の近い順に並びます。</span><span>画面例(架空のデータです)</span></p>
      <table className="wb-table">
        <thead><tr><th>期限</th><th>番号</th><th className="opt">貨物</th><th>工程</th><th className="opt">検品</th></tr></thead>
        <tbody>{ROWS.map((r) => {
          const cut = plus(r.cut); const f = FLOWS[r.flow];
          const stages = f.stages.map((s, i) => ({ key: s.key, label: s.label, done: i < r.done, started: i < r.done, photos: 0, photosTotal: 0 }));
          return (
            <tr key={r.no}>
              <td className={`wb-cut${isUrgent(cut) ? ' urgent' : ''}`}><b>{shortDate(cut)}</b><div className="wb-sub">{cutText(cut)}</div><div className="wb-sub">{f.deadline}</div></td>
              <td><b>{r.no}</b><div className="wb-sub">{f.label}</div></td>
              <td className="opt">{r.cargo}<div className="wb-sub">{r.cust}</div></td>
              <td><StageStrip progress={{ stages, current: stages.find((s) => !s.done) ?? null }} /></td>
              <td className="opt">{r.ng ? <Badge tone="negative" style={{ whiteSpace: 'nowrap' }}>{r.ng}</Badge> : '問題なし'}</td>
            </tr>
          );
        })}</tbody>
      </table>
    </>
  );
}
