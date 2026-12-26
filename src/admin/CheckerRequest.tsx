import { useEffect, useState } from 'react';
import type { AdminRepo } from './repo';
import { buildCheckerRequest, type RequestInput } from '../domain/requestText';
import { RequestMessage } from '../ui/RequestMessage';
import { Button } from '../ui/kit';
import { C } from '../ui/tokens';

/** 乙仲に写真を確認してもらう。リンクを付けると、そのあと届く写真は乙仲が送るまで事務所には見えない。 */
export function CheckerRequest({ repo, orderId, info, onMade }: { repo: AdminRepo; orderId: string; info: Omit<RequestInput, 'link'>; onMade?: () => void }) {
  const [token, setToken] = useState<string | null | undefined>();
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { let off = false; repo.getCheckerToken(orderId).then((t) => !off && setToken(t)).catch(() => !off && setToken(null)); return () => { off = true; }; }, [repo, orderId]);
  async function make() {
    setBusy(true); setFailed(false);
    try { setToken(await repo.ensureCheckerToken(orderId)); onMade?.(); } catch { setFailed(true); } finally { setBusy(false); }
  }
  if (token === undefined) return <p style={{ fontSize: 14, color: C.text }}>読み込み中…</p>;
  if (!token) return (
    <div style={{ fontSize: 14, lineHeight: 1.7 }}>
      <p style={{ margin: '0 0 6px' }}>このあと現場から届く写真は、まず乙仲が確認します。乙仲が選んで送った写真だけが、この画面に出ます。</p>
      <p style={{ margin: '0 0 14px', color: C.text }}>送られなかった写真は、枚数と理由だけが分かります。すでに届いている写真はそのまま見られます。この作業では、あとから元に戻せません。</p>
      {failed && <p role="alert" style={{ color: C.negative, margin: '0 0 10px' }}>つくれませんでした。通信を確認してもう一度お試しください。</p>}
      <Button onClick={make} disabled={busy}>{busy ? '作成中…' : '確認用リンクをつくる'}</Button>
    </div>
  );
  const url = `${location.origin}/k/${token}`;
  return (
    <div>
      <p style={{ fontSize: 14, lineHeight: 1.7, margin: '0 0 12px', color: C.text }}>先にこちらで開かないでください。最初に開いた方が暗証番号を決めます。撮影リンクも、乙仲の画面から作業する方へ送れます。</p>
      <RequestMessage text={buildCheckerRequest({ ...info, link: url })} subject={`写真確認のお願い ${info.nos[0] ?? ''}`} url={url} testId="checker-link" />
    </div>
  );
}
