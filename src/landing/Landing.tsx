import { Fragment, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BrandKana } from '../ui/kit';
import { SlotDiagram } from '../ui/SlotDiagram';
import { HeroScene } from './HeroScene';
import { SampleBoard } from './SampleBoard';
import { slotInstruction, slotLabel } from '../domain/slotText';
import { FLOWS, STAGE_SHOTS, type FlowKey } from '../domain/flows';

const QA: [string, string][] = [
  ['アプリの登録は必要ですか。', '必要ありません。撮影する方も受け取る方も、届いたリンクを開くだけです。ログインが要るのは作業を登録する事務所だけです。'],
  ['現場の方に細かい入力は頼みにくいのですが。', 'リンクを開いて撮るだけの方法を選べます。撮った写真は自動で届き、撮影日ごとに並びます。撮る箇所や検品項目を案内する方法と、作業ごとに使い分けられます。'],
  ['コンテナ以外の貨物にも使えますか。', '航空貨物、CFS へ運ぶ LCL 貨物、倉庫での保管、一般車両での配送に使えます。'],
  ['入荷と出荷の日が違うときは、リンクを分けますか。', '一つのリンクを使い続けます。工程ごとに別の日、別の方が続きを入力できます。'],
  ['コンテナ番号が決まる前でも依頼できますか。', 'できます。Booking No. だけで依頼を出し、コンテナ番号とシール番号は現場の方が同じ画面から入力します。'],
  ['電波の届かない倉庫でも使えますか。', '撮影画面を開いたあとに電波が切れても、写真は端末に残り、つながったときに送信されます。検品結果とコンテナ番号の保存には電波が必要です。送信が終わるまで画面は閉じないでください。'],
  ['あとから写真を差し替えられますか。', 'レポートを発行した時点の写真で固定されます。撮り直した場合は、あらためて発行します。'],
  ['送ったリンクを止められますか。', '受取側のリンクは、事務所の画面からいつでも無効にできます。'],
];

// 実際に公開した変更だけを書く。
const LOG: [string, string][] = [
  ['2026.12.24', '海外の荷受人やドライバーに、英語・ロシア語などで写真と撮影リンクを送れるようになりました。'],
  ['2026.12.24', '配送ドライバーが、荷物とサイン済みの受領書を撮って送れるようになりました。'],
  ['2026.12.24', '開いて撮るだけで写真が届く方法を追加しました。'],
  ['2026.12.24', 'LINE・メールの文面に番号と異常の有無が入るようになりました。'],
  ['2026.12.24', '輸出・輸入・保管の流れに対応しました。'],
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
        <BrandKana />
        <nav aria-label="メニュー">
          <a href="/sample">見本</a><a href="#shots">確認する内容</a><a href="#qa">よくあるご質問</a>
          <button type="button" className="lp-btn lp-btn-line" onClick={() => nav('/admin')}>ログイン</button>
        </nav>
      </div></header>

      <main>
        <div className="lp-hero"><div className="lp-in">
          <div className="lp-copy">
            <h1>倉庫の検品と写真を、リンクひとつで受け取る。</h1>
            <p className="lp-lead">倉庫へリンクを送ると、現場の方がスマートフォンで確認して撮影します。結果は番号と異常の有無が分かる形で届きます。現場の方も受け取る方も、アプリやログインは要りません。</p>
            <div className="lp-cta"><a className="lp-btn lp-btn-big" href="/sample">見本を見る</a><a href="mailto:sales_japan@mtlship.com">利用について問い合わせる</a></div>
            <p className="lp-scope">輸出(航空・FCL・LCL)、輸入、保管に対応</p>
          </div>
          <HeroScene />
        </div></div>

        <section className="lp-sec lp-first"><div className="lp-in">
          <h2>事務所では、期限の近い順に並びます</h2>
          <p className="lp-note">CUT や搬入期限までに何が残っているか、どの貨物に異常があるかが一覧で分かります。</p>
          <div className="lp-sample"><SampleBoard /></div>
        </div></section>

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

        <section className="lp-sec" id="qa"><div className="lp-in">
          <h2>よくあるご質問</h2>
          <dl className="lp-qa">{QA.map(([q, a]) => <div key={q}><dt>{q}</dt><dd>{a}</dd></div>)}</dl>
        </div></section>

      </main>

      <footer className="lp-foot">
        <div className="lp-in lp-news"><b>更新履歴</b><dl>{LOG.slice(0, 3).map(([d, t]) => <Fragment key={t}><dt>{d}</dt><dd>{t}</dd></Fragment>)}</dl></div>
        <div className="lp-in">
        <span>ConCheck 運営 <a href="https://jpn.mtlship.com">MTL Japan</a></span>
        <span>ご利用のお問い合わせ <a href="mailto:sales_japan@mtlship.com">sales_japan@mtlship.com</a></span>
        </div>
      </footer>
    </div>
  );
}
