import { useEffect, useState } from 'react';
import type { AdminRepo } from './repo';
import { buildDriverRequest, type RequestInput } from '../domain/requestText';
import { RequestMessage } from '../ui/RequestMessage';
import { Button } from '../ui/kit';
import { C } from '../ui/tokens';

/** 配送ドライバーへ送るリンク。開いた時点で発行し、有効なものがあれば同じリンクを使う。 */
export function DriverRequest({ repo, orderId, info }: { repo: AdminRepo; orderId: string; info: Omit<RequestInput, 'link'> }) {
  const [token, setToken] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const issue = () => { setFailed(false); repo.ensureDriverToken(orderId).then(setToken).catch(() => setFailed(true)); };
  useEffect(issue, [repo, orderId]);
  if (failed) return <div role="alert" style={{ fontSize: 14, color: C.negative }}><p style={{ marginTop: 0 }}>リンクを発行できませんでした。</p><Button variant="ghost" onClick={issue}>もう一度試す</Button></div>;
  if (!token) return <div style={{ fontSize: 13, color: C.text }}>リンクを発行しています…</div>;
  const link = `${location.origin}/d/${token}`;
  return (
    <div>
      <p style={{ margin: '0 0 10px', fontSize: 13, color: C.text }}>荷物とサイン済みの受領書を撮るだけの画面が開きます。お届け先や連絡事項は、文面に書き足してください。発行から30日使え、レポートの発行後も写真を受け取れます。</p>
      <RequestMessage text={buildDriverRequest({ ...info, link })} subject={`配達時の撮影のお願い ${info.nos[0] ?? ''}`} url={link} testId="driver-link" />
    </div>
  );
}
