import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Brand } from '../ui/kit';
import { SampleNote } from '../ui/SampleNote';
import { ViewerGallery } from '../viewer/ViewerGallery';
import { QuickCapture } from '../worker/QuickCapture';
import { DriverCapture } from '../worker/DriverCapture';
import { WorkerCapture } from '../worker/WorkerCapture';
import { buildReport } from '../domain/requestText';
import { sampleDriverClient, sampleManifest, sampleWorkerClient, type SampleKind } from './sampleData';

export function SampleHome() {
  const [text, setText] = useState('');
  useEffect(() => { void sampleManifest('export').then((m) => setText(buildReport(m, `${location.origin}/sample/report/export`))); }, []);
  return (
    <div className="lp">
      <header className="lp-head"><div className="lp-in"><Brand /></div></header>
      <main>
        <section className="lp-sec" style={{ borderTop: 0 }}><div className="lp-in">
          <h1 className="lp-sample-h">ConCheck の見本</h1>
          <p className="lp-note">貨物が倉庫に入ってから出るまでの検品と写真を、リンクひとつで受け渡しします。登録もログインも要りません。</p>
          <SampleNote>会社名・番号・日付はすべて架空です。</SampleNote>
          <ul className="lp-samples">
            <li><Link to="/sample/report/export">受け取るレポート(輸出)</Link><span>入荷検品、保管、バンニング。外装の異常が1件ある例です。</span></li>
            <li><Link to="/sample/report/import">受け取るレポート(輸入)</Link><span>デバンニングから配送車への積込まで。個数が予定と違う例です。</span></li>
            <li><Link to="/sample/report/delivery">受け取るレポート(配達)</Link><span>引き渡した荷物と、サイン済みの受領書です。</span></li>
            <li><Link to="/sample/quick">撮るだけの画面を試す</Link><span>開いて撮れば、そのまま事務所へ届きます。見本では送信されません。</span></li>
            <li><Link to="/sample/work">項目に沿って撮る画面を試す</Link><span>撮る箇所と検品項目を順に案内します。見本では送信されません。</span></li>
            <li><Link to="/sample/driver">配送ドライバーの画面を試す</Link><span>荷物と受領書を撮るだけで、配達の記録が届きます。見本では送信されません。</span></li>
          </ul>
        </div></section>
        <section className="lp-sec"><div className="lp-in">
          <h2>LINE にはこのように届きます</h2>
          <p className="lp-note">リンクを開く前に、番号・作業日・異常の有無が分かります。メールでも同じ文面を送れます。</p>
          <pre className="lp-line" data-testid="line-sample">{text}</pre>
        </div></section>
      </main>
      <footer className="lp-foot"><div className="lp-in">
        <span>ConCheck 運営 <a href="https://jpn.mtlship.com">MTL Japan</a></span>
        <span>ご利用のお問い合わせ <a href="mailto:sales_japan@mtlship.com">sales_japan@mtlship.com</a></span>
      </div></footer>
    </div>
  );
}

export function SampleReport() {
  const { kind } = useParams();
  const k: SampleKind = kind === 'import' || kind === 'delivery' ? kind : 'export';
  const client = useMemo(() => ({ bootstrap: () => sampleManifest(k) }), [k]);
  return <ViewerGallery client={client} sample />;
}

export function SampleWork() {
  const client = useMemo(() => sampleWorkerClient(), []);
  return <WorkerCapture client={client} sample />;
}

export function SampleDriver() {
  const client = useMemo(() => sampleDriverClient(), []);
  return <DriverCapture client={client} sample />;
}

export function SampleQuick() {
  const client = useMemo(() => sampleWorkerClient(), []);
  return <QuickCapture client={client} sample />;
}
