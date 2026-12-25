import { useEffect, useState } from 'react';
import type { AdminRepo } from './repo';
import type { ViewerManifest } from '../domain/viewer';
import { CustomerMessage } from './CustomerMessage';
import { Button } from '../ui/kit';
import { useConfirm } from '../ui/overlays';
import { C } from '../ui/tokens';

/** 作業の途中で、いま届いている写真を荷受人・お客様に見せる。撮影リンクは閉じない。 */
export function InterimShare({ repo, orderId, count, sign, place, email }: {
  repo: AdminRepo; orderId: string; count: number; sign: () => Promise<ViewerManifest>; place?: string | null; email?: string | null;
}) {
  const confirm = useConfirm();
  const [token, setToken] = useState<string | null>(null);
  const [shown, setShown] = useState<ViewerManifest | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let off = false;
    repo.getViewerToken(orderId).then(async (t) => {
      const m = t ? await repo.getViewerManifest(t) : null;
      if (!off && t && m) { setToken(t); setShown(m); }
    }).catch(() => {});
    return () => { off = true; };
  }, [repo, orderId]);
  async function make() {
    setBusy(true); setFailed(false);
    try { const m = await sign(); const r = await repo.publish(orderId, m, { interim: true }); setShown(m); setToken(r.viewerToken); }
    catch { setFailed(true); } finally { setBusy(false); }
  }
  async function stop() {
    if (!(await confirm({ title: '公開の停止', message: 'すでに送ったリンクも開けなくなります。止めますか。もう一度リンクをつくると、同じリンクがまた使えます。', confirmLabel: '見られないようにする', danger: true }))) return;
    try { await repo.revokePublication(orderId); setToken(null); setShown(null); } catch { setFailed(true); }
  }
  const sent = shown?.containers.reduce((n, c) => n + c.photos.length, 0) ?? 0;
  return (
    <div>
      <p style={{ margin: '0 0 12px', fontSize: 14 }}>{count ? `いま届いている写真${count}枚を、リンクで見てもらえます。作業はそのまま続けられます。` : 'まだ写真がありません。先に「作業者へ送る」で撮影を頼んでください。'}</p>
      {failed && <div role="alert" style={{ fontSize: 14, color: C.negative, marginBottom: 10 }}>処理できませんでした。もう一度お試しください。</div>}
      {!token && <Button onClick={make} disabled={!count || busy}>{busy ? '作成中…' : '写真を見るリンクをつくる'}</Button>}
      {token && shown && <>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', marginBottom: 14, fontSize: 14 }}>
          <span>リンクで見える写真 <b>{sent}枚</b></span>
          <Button variant={sent === count ? 'ghost' : undefined} onClick={make} disabled={busy}>{busy ? '更新中…' : '最新の写真に更新する'}</Button>
          <Button variant="ghost" onClick={stop} disabled={busy}>見られないようにする</Button>
        </div>
        <CustomerMessage manifest={shown} token={token} place={place} email={email} interim />
      </>}
    </div>
  );
}
