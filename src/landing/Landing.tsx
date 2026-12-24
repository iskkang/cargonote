import { Fragment, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Brand } from '../ui/kit';
import { SlotDiagram } from '../ui/SlotDiagram';
import { SampleBoard } from './SampleBoard';
import { slotInstruction, slotLabel } from '../domain/slotText';
import { FLOWS, STAGE_SHOTS, type FlowKey } from '../domain/flows';

const QA: [string, string][] = [
  ['アプリの登録は必要ですか。', '必要ありません。撮影する方も受け取る方も、届いたリンクを開くだけです。ログインが要るのは作業を登録する事務所だけです。'],
  ['コンテナ以外の貨物にも使えますか。', '航空貨物、CFS へ運ぶ LCL 貨物、倉庫での保管、一般車両での配送に使えます。'],
  ['入荷と出荷の日が違うときは、リンクを分けますか。', '一つのリンクを使い続けます。工程ごとに別の日、別の方が続きを入力できます。'],
  ['コンテナ番号が決まる前でも依頼できますか。', 'できます。Booking No. だけで依頼を出し、コンテナ番号とシール番号は現場の方が同じ画面から入力します。'],
  ['電波の届かない倉庫でも使えますか。', '撮影画面を開いたあとに電波が切れても、写真は端末に残り、つながったときに送信されます。検品結果とコンテナ番号の保存には電波が必要です。送信が終わるまで画面は閉じないでください。'],
  ['あとから写真を差し替えられますか。', 'レポートを発行した時点の写真で固定されます。撮り直した場合は、あらためて発行します。'],
  ['送ったリンクを止められますか。', '受取側のリンクは、事務所の画面からいつでも無効にできます。'],
];

// 実際に公開した変更だけを書く。
const LOG: [string, string][] = [
  ['2026.12.24', 'レポートを LINE・メールで送るとき、番号・作業日・異常の有無が文面に入るようにしました。見本も用意しました。'],
  ['2026.12.24', '輸出・輸入・保管の流れに対応。個数・ラベル・外装・包装の検品結果と、置き場、保管日数を記録できるようにしました。異常の種類と対象個数、寸法・重量、引き渡した相手も残せます。'],
  ['2026.12.24', '日本発の一般輸出向けの撮影項目を追加しました。'],
  ['2026.08.06', '画面をすべて日本語にしました。'],
  ['2026.07.05', '積付計算に、複数コンテナと積み重ね制限を追加しました。'],
];

export function Landing() {
  const nav = useNavigate();
  const [kind, setKind] = useState<FlowKey>('export_fcl');
  return (
    <div className="lp">
      <header className="lp-head"><div className="lp-in">
        <Brand />
        <nav aria-label="メニュー">
          <a href="#shots">確認する内容</a><a href="#flow">使い方</a><a href="#log">更新履歴</a>
          <button type="button" className="lp-btn" onClick={() => nav('/admin')}>ログイン</button>
        </nav>
      </div></header>

      <main>
        <div className="lp-in lp-top">
          <h1>貨物が倉庫に入ってから出るまでを、写真と検品で残す。</h1>
          <p className="lp-lead">倉庫にリンクを送ると、確認する項目と撮る箇所が工程ごとに表示されます。結果は届いた順に事務所の一覧へ反映されます。</p>
          <div className="lp-sample"><SampleBoard /></div>
        </div>

        <section className="lp-sec" id="shots"><div className="lp-in">
          <h2>確認する内容</h2>
          <p className="lp-note">業務の流れに合わせて、工程ごとに検品項目と撮影箇所が変わります。図の緑の部分が、写っていてほしいところです。</p>
          <div className="lp-tabs" role="tablist">
            {(['export_air', 'export_fcl', 'export_lcl', 'import_fcl', 'import_lcl', 'storage'] as const).map((k) => (
              <button key={k} type="button" role="tab" aria-selected={kind === k} onClick={() => setKind(k)}>{FLOWS[k].label}</button>
            ))}
          </div>
          <ol className="lp-stages">
            {FLOWS[kind].stages.map((st) => (
              <li key={st.key}>
                <div className="lp-stage"><h3>{st.label}</h3>{st.checks.length > 0 && <ul>{st.checks.map((c) => <li key={c.key}>{c.label}{c.optional ? '(任意)' : ''}</li>)}</ul>}{st.key === 'van' && <ul><li>コンテナ番号</li><li>シール番号</li></ul>}</div>
                <ul className="lp-shots">
                  {STAGE_SHOTS[st.key].map((k) => <li key={k}><div><SlotDiagram slotKey={k} width="100%" /></div><b>{slotLabel(k)}</b><span>{slotInstruction(k)}</span></li>)}
                </ul>
              </li>
            ))}
          </ol>
        </div></section>

        <section className="lp-sec" id="flow"><div className="lp-in lp-two">
          <div>
            <h2>作業する方(倉庫・荷主)</h2>
            <ol>
              <li>メールか LINE で届いたリンクを、スマートフォンで開きます。</li>
              <li>いまの工程を選び、個数や外装の状態を入力します。</li>
              <li>図のとおりに写真を撮って、提出します。続きの工程は後日でもかまいません。</li>
            </ol>
            <p className="lp-note" style={{ marginTop: 14 }}>あとから破損や数量違いの申し出があったとき、どの時点の状態かを示す記録になります。</p>
          </div>
          <div>
            <h2>受け取る方(お客様・代理店)</h2>
            <ol>
              <li>届いたリンクを開くと、検品結果と写真が一つの画面に並びます。写真には撮影日時が付きます。</li>
              <li>必要な写真だけを選んで保存したり、全体を PDF にしたりできます。</li>
            </ol>
            <p className="lp-note" style={{ marginTop: 14 }}>写真をパソコンに移してメールに添付する作業は要りません。</p>
          </div>
        </div></section>

        <section className="lp-sec"><div className="lp-in">
          <h2>見本</h2>
          <p style={{ margin: 0 }}><a href="/sample">届くレポートと、作業する方の画面を試す</a></p>
        </div></section>

        <section className="lp-sec"><div className="lp-in">
          <h2>よくあるご質問</h2>
          <dl className="lp-qa">{QA.map(([q, a]) => <div key={q}><dt>{q}</dt><dd>{a}</dd></div>)}</dl>
        </div></section>

        <section className="lp-sec" id="log"><div className="lp-in">
          <h2 style={{ marginBottom: 14 }}>更新履歴</h2>
          <dl className="lp-log">{LOG.map(([d, t]) => <Fragment key={t}><dt>{d}</dt><dd>{t}</dd></Fragment>)}</dl>
        </div></section>
      </main>

      <footer className="lp-foot"><div className="lp-in">
        <span>ConCheck 運営 <a href="https://jpn.mtlship.com">MTL Japan</a></span>
        <span>ご利用のお問い合わせ <a href="mailto:sales_japan@mtlship.com">sales_japan@mtlship.com</a></span>
      </div></footer>
    </div>
  );
}
