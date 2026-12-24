import { RequestMessage } from '../ui/RequestMessage';
import { C } from '../ui/tokens';
import { Card } from '../ui/kit';
import { sampleInvite } from '../sample/text';

/** 取引先へ見本を案内する。文面を直してから LINE・メールで送る。 */
export function SampleShare() {
  const link = `${location.origin}/sample`;
  return (
    <Card style={{ maxWidth: 720 }}>
      <p style={{ margin: '0 0 12px', fontSize: 14 }}><a href="/sample" target="_blank" rel="noreferrer" style={{ color: C.teal, fontWeight: 700 }}>見本を開いて確かめる</a></p>
      <RequestMessage text={sampleInvite(link)} subject="検品・作業写真の受け渡し「ConCheck」の見本" url={link} testId="sample-link" />
    </Card>
  );
}
