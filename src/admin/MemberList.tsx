import { useEffect, useState } from 'react';
import type { AdminRepo, Member } from './repo';
import { toDisplayId } from '../auth/loginId';
import { takenAt } from '../ui/CheckTable';
import { ShareLinkBar } from '../ui/ShareLinkBar';
import { Button, EmptyState, Skeleton } from '../ui/kit';
import { C } from '../ui/tokens';
import { useT } from './i18n';

/** 同じ会社のメンバーと、追加するための登録リンク。 */
export function MemberList({ repo }: { repo: AdminRepo }) {
  const t = useT();
  const [rows, setRows] = useState<Member[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const load = () => { setFailed(false); repo.listMembers().then(setRows).catch(() => setFailed(true)); };
  useEffect(load, [repo]);

  async function invite() {
    setBusy(true); setError(false);
    try { setUrl(`${location.origin}/join/${await repo.createInvite()}`); } catch { setError(true); } finally { setBusy(false); }
  }

  if (failed) return <EmptyState title={t.review.loadErr} action={<Button onClick={load}>{t.review.retry}</Button>} />;
  if (!rows) return <Skeleton height={120} />;
  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <Button onClick={invite} disabled={busy}>{url ? 'もう1人分のリンクを発行' : 'メンバーを追加'}</Button>
        {error && <p role="alert" style={{ color: C.negative, fontSize: 13 }}>発行できませんでした。通信を確認してもう一度お試しください。</p>}
        {url && <div style={{ marginTop: 14 }}>
          <p style={{ color: C.text, fontSize: 14, lineHeight: 1.7, margin: '0 0 8px' }}>追加する方にこのリンクを送ってください。1人だけ、7日以内に使えます。登録した方は、この会社の作業をすべて見て、変更できます。</p>
          <ShareLinkBar url={url} title="ConCheck メンバー登録のご案内" text={`ConCheck のメンバー登録をお願いします。\n下のリンクを開き、ID とパスワードを決めてください。\n${url}\n\n1人だけ、7日以内に使えるリンクです。ほかの方には送らないでください。`} testId="invite-link" />
        </div>}
      </div>
      <div style={{ overflowX: 'auto' }}>
        <table className="wb-table">
          <thead><tr><th>ID</th><th>登録した日時</th></tr></thead>
          <tbody>{rows.map((m) => <tr key={m.login} data-testid="member-row"><td><b>{toDisplayId(m.login)}</b></td><td>{takenAt(m.joinedAt)}</td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}
