import { Badge } from '../ui/kit';
import { cutText, isUrgent, shortDate } from '../domain/cut';

const plus = (n: number) => {
  const d = new Date(); d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const ROWS = [
  { cut: 1, no: 'SMPU1002340', seal: '', cust: 'サンプル機械', vessel: 'SAMPLE VESSEL A', done: 5, need: 8, tone: 'neutral', status: '撮影中' },
  { cut: 2, no: '番号未定', seal: '', cust: 'サンプル部品', vessel: 'SAMPLE VESSEL B', done: 0, need: 8, tone: 'caution', status: '未撮影' },
  { cut: 5, no: 'SMPU1008712', seal: 'SL000123', cust: 'サンプル商事', vessel: 'SAMPLE VESSEL A', done: 8, need: 8, tone: 'positive', status: '確認待ち' },
] as const;

/** 事務所の作業一覧の例。実在の貨物ではないことを必ず表示する。 */
export function SampleBoard() {
  return (
    <>
      <p className="lp-cap"><span>事務所の作業一覧。CY CUT の近い順に並びます。</span><span>画面例(架空のデータです)</span></p>
      <table className="wb-table">
        <thead><tr><th>CY CUT</th><th>コンテナ</th><th className="opt">荷主</th><th className="opt">本船</th><th>写真</th><th>状態</th></tr></thead>
        <tbody>{ROWS.map((r) => {
          const cut = plus(r.cut);
          const urgent = isUrgent(cut) && r.done < r.need;
          return (
            <tr key={r.no}>
              <td className={`wb-cut${urgent ? ' urgent' : ''}`}><b>{shortDate(cut)}</b><div className="wb-sub" style={urgent ? { color: '#B9281C', fontWeight: 700 } : undefined}>{cutText(cut)}</div></td>
              <td><b>{r.no}</b>{r.seal && <div className="wb-sub">シール {r.seal}</div>}</td>
              <td className="opt">{r.cust}</td><td className="opt">{r.vessel}</td>
              <td style={{ whiteSpace: 'nowrap' }}>{r.done} / {r.need}</td>
              <td><Badge tone={r.tone} style={{ whiteSpace: 'nowrap' }}>{r.status}</Badge></td>
            </tr>
          );
        })}</tbody>
      </table>
    </>
  );
}
