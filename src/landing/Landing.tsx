import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Brand } from '../ui/kit';
import { SlotDiagram } from '../ui/SlotDiagram';
import { SampleBoard } from './SampleBoard';
import { slotInstruction, slotLabel } from '../domain/slotText';
import { KIND_LABEL, type WorkKind } from '../domain/workKind';

const SHOTS: Record<WorkKind, string[]> = {
  container: ['empty', 'half', 'full', 'shoring', 'one_door', 'sealed', 'seal', 'csc'],
  warehouse: ['wh_arrival', 'wh_quantity', 'wh_label', 'wh_stored', 'wh_out', 'wh_loaded'],
};

const QA: [string, string][] = [
  ['アプリの登録は必要ですか。', '必要ありません。撮影する方も受け取る方も、届いたリンクを開くだけです。ログインが要るのは作業を登録する事務所だけです。'],
  ['コンテナ番号が決まる前でも依頼できますか。', 'できます。Booking No. だけで依頼を出し、コンテナ番号とシール番号は現場の方が同じ画面から入力します。'],
  ['電波の届かない倉庫でも使えますか。', '撮影画面を開いたあとに電波が切れても、写真は端末に残り、つながったときに送信されます。送信が終わるまで画面は閉じないでください。'],
  ['あとから写真を差し替えられますか。', 'レポートを発行した時点の写真で固定されます。撮り直した場合は、あらためて発行します。'],
  ['送ったリンクを止められますか。', '受取側のリンクは、事務所の画面からいつでも無効にできます。'],
];

// 実際に公開した変更だけを書く。
const LOG: [string, string][] = [
  ['2026.12.24', '倉庫作業を追加。CY CUT の近い順に作業を表示。コンテナ番号・シール番号を現場から入力できるようにしました。'],
  ['2026.12.24', '日本発の一般輸出向けの撮影項目を追加しました。'],
  ['2026.08.06', '画面をすべて日本語にしました。'],
  ['2026.07.05', '積付計算に、複数コンテナと積み重ね制限を追加しました。'],
];

export function Landing() {
  const nav = useNavigate();
  const [kind, setKind] = useState<WorkKind>('container');
  return (
    <div className="lp">
      <header className="lp-head"><div className="lp-in">
        <Brand />
        <nav aria-label="メニュー">
          <a href="#shots">撮影する箇所</a><a href="#flow">使い方</a><a href="#log">更新履歴</a>
          <button type="button" className="lp-btn" onClick={() => nav('/admin')}>ログイン</button>
        </nav>
      </div></header>

      <main>
        <div className="lp-in lp-top">
          <h1>バンニングの写真を、CUT までにそろえる。</h1>
          <p className="lp-lead">荷主や倉庫にリンクを送ると、撮る箇所が順に表示されます。届いた写真は作業ごとに並び、不足があればすぐ分かります。</p>
          <div className="lp-sample"><SampleBoard /></div>
        </div>

        <section className="lp-sec" id="shots"><div className="lp-in">
          <h2>撮影する箇所</h2>
          <p className="lp-note">撮影画面にも同じ図が出ます。緑の部分が、写っていてほしいところです。</p>
          <div className="lp-tabs" role="tablist">
            {(['container', 'warehouse'] as const).map((k) => (
              <button key={k} type="button" role="tab" aria-selected={kind === k} onClick={() => setKind(k)}>{KIND_LABEL[k]}({SHOTS[k].length}枚)</button>
            ))}
          </div>
          <ul className={`lp-shots${kind === 'warehouse' ? ' six' : ''}`}>
            {SHOTS[kind].map((k) => (
              <li key={k}><div><SlotDiagram slotKey={k} width="100%" /></div><b>{slotLabel(k)}</b><span>{slotInstruction(k)}</span></li>
            ))}
          </ul>
        </div></section>

        <section className="lp-sec" id="flow"><div className="lp-in lp-two">
          <div>
            <h2>撮影する方(荷主・倉庫)</h2>
            <ol>
              <li>メールか LINE で届いたリンクを、スマートフォンで開きます。</li>
              <li>図のとおりに撮ります。順番は自由で、撮り直しもできます。</li>
              <li>コンテナ番号とシール番号を入力して、提出します。</li>
            </ol>
            <p className="lp-note" style={{ marginTop: 14 }}>到着地で破損や数量違いの申し出があったとき、出荷時の状態を示す記録になります。</p>
          </div>
          <div>
            <h2>受け取る方(お客様・代理店)</h2>
            <ol>
              <li>届いたリンクを開くと、写真・コンテナ番号・シール番号が一つの画面に並びます。</li>
              <li>必要な写真だけを選んで保存できます。</li>
            </ol>
            <p className="lp-note" style={{ marginTop: 14 }}>写真をパソコンに移してメールに添付する作業は要りません。</p>
          </div>
        </div></section>

        <section className="lp-sec"><div className="lp-in">
          <h2>よくあるご質問</h2>
          <dl className="lp-qa">{QA.map(([q, a]) => <div key={q}><dt>{q}</dt><dd>{a}</dd></div>)}</dl>
        </div></section>

        <section className="lp-sec" id="log"><div className="lp-in">
          <h2 style={{ marginBottom: 14 }}>更新履歴</h2>
          <dl className="lp-log">{LOG.map(([d, t]) => [<dt key={`${t}d`}>{d}</dt>, <dd key={t}>{t}</dd>])}</dl>
        </div></section>
      </main>

      <footer className="lp-foot"><div className="lp-in">
        <span>ConCheck 運営 <a href="https://jpn.mtlship.com">MTL Japan</a></span>
        <span>ご利用のお問い合わせ <a href="mailto:sales_japan@mtlship.com">sales_japan@mtlship.com</a></span>
      </div></footer>
    </div>
  );
}
