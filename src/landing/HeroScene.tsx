import { SlotDiagram } from '../ui/SlotDiagram';

/** 現場の画面と、そこから届く文面。同じ貨物の同じ異常が、左から右へ渡る様子を見せる。 */
export function HeroScene() {
  return (
    <div className="hs" role="img" aria-label="現場のスマートフォンで外装の異常を記録すると、お客様に番号と異常の内容が届く画面例">
      <figure className="hs-a" aria-hidden="true">
        <figcaption>現場で確認して撮る</figcaption>
        <div className="hs-phone">
          <div className="hs-bar"><b>入荷検品</b><span>2/3</span></div>
          <div className="hs-prog"><i /></div>
          <div className="hs-q"><b>外装の状態</b><div><span>問題なし</span><span className="ng">異常あり</span></div><em>つぶれ / 1個 / 下段の右角</em></div>
          {([['wh_arrival', '貨物の外装', true], ['wh_quantity', '荷姿・個数', true], ['wh_label', 'ラベル・ケースマーク', false]] as const).map(([k, l, done]) => (
            <div className="hs-row" key={k}><SlotDiagram slotKey={k} width={58} /><b>{l}</b><span className={done ? 'ok' : 'go'}>{done ? '撮影済み' : '撮影'}</span></div>
          ))}
        </div>
      </figure>
      <figure className="hs-b" aria-hidden="true">
        <figcaption>お客様に届く</figcaption>
        <div className="hs-msg">
          <b>作業写真レポート</b>
          <p>輸出・海上 FCL / サンプル商事</p>
          <p>番号:CSQU3054383<br />貨物:機械部品 / 8 PLT<br />写真:13枚</p>
          <p className="ng">検品:異常 1件<br />・外装の状態 つぶれ、1個、下段の右角</p>
          <p className="u">写真と検品結果を見る</p>
        </div>
        <small>LINE・メールで送れます。画面例は架空のデータです。</small>
      </figure>
    </div>
  );
}
