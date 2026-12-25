import { toDisplayId } from '../auth/loginId';
import { useEffect, useState } from 'react';
import type { AdminRepo, DeletedJob } from './repo';
import { takenAt } from '../ui/CheckTable';
import { Button, EmptyState, Skeleton } from '../ui/kit';
import { useT } from './i18n';

/** 削除した作業の一覧。DB が削除のときに残した記録をそのまま見せる。 */
export function DeletedList({ repo }: { repo: AdminRepo }) {
  const t = useT();
  const [rows, setRows] = useState<DeletedJob[] | null>(null);
  const [failed, setFailed] = useState(false);
  const load = () => { setFailed(false); repo.listDeleted().then((r) => setRows([...r].sort((a, b) => b.at.localeCompare(a.at)))).catch(() => setFailed(true)); };
  useEffect(load, [repo]);
  if (failed) return <EmptyState title={t.review.loadErr} action={<Button onClick={load}>{t.review.retry}</Button>} />;
  if (!rows) return <Skeleton height={120} />;
  if (!rows.length) return <EmptyState title="削除した作業はありません" />;
  return (
    <div style={{ overflowX: 'auto' }}>
      <table className="wb-table">
        <thead><tr><th>番号</th><th>取引先</th><th>写真</th><th>削除した日時</th><th>削除した人</th></tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} data-testid="deleted-row">
              <td><b>{r.no}</b></td><td>{r.customer}</td><td>{r.photos}枚</td><td>{takenAt(r.at)}</td><td>{r.actor === 'system' ? 'システム' : toDisplayId(r.actor)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
