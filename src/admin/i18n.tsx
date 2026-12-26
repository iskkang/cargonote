import { createContext, useContext, type ReactNode } from 'react';

// 日本市場向けに日本語のみを扱う。ko/en/zh/ru は廃止した。
// 型の形は残す — 将来また複数言語に戻すときの差し込み口を明示しておく。
export type AdminLang = 'ja';
export const ADMIN_LANGS: { code: AdminLang; label: string }[] = [{ code: 'ja', label: '日本語' }];

const ja = {
  noCompany: { title: '会社が登録されていません', text: 'このアカウントは、まだどの会社にも登録されていません。ConCheck の担当者に、次の ID をお知らせください。' },
  nav: { home: '進行中の作業', new: '作業を登録', export: '輸出', import: '輸入', stock: '保管中の貨物', delivery: '配送・受領書', customers: '取引先', reports: '発行済みレポート', load: '積付計算', sample: '見本を送る', members: 'メンバー', deleted: '削除した作業' },
  load: { title: '積付計算', sub: '貨物リストから 20/40/40HQ の積載率と必要コンテナ本数を試算します。', addRow: '＋ 貨物を追加', name: '品名', qty: '数量', dimsCm: '寸法 L・W・H (cm)', weight: '重量(kg)', stack: '積み重ね', util: '想定積載率', results: '積付の試算', totalCbm: '総容積', totalWeight: '総重量', totalQty: '総数量', needed: '必要コンテナ', fill: '積載率', bindVol: '容積で決まる', bindWt: '重量で決まる', maxUnits: '1本あたり最大', unit: '本', recommended: '推奨', notFit: '寸法超過', freight: '運賃(1本あたり・任意)', empty: '貨物を追加すると結果が出ます。', disclaimer: '容積と重量にもとづく試算です。実際の積載率は貨物の形状や積み重ねの制約に左右されます。', remove: '削除', view3d: '3D 積付図', rotate: '回転', packed: '積付済み', unplaced: '未積付', cap: '表示は上位のみ', upload: 'Excel・CSV を取り込む', uploadHint: '列: 品名・数量・L・W・H・重量・積み重ね(任意)', color: '色', lay: '横倒し', maxLayers: '最大段数', maxLayersHint: '0 = 無制限', cog: '重心', cogL: '長さ方向', cogW: '幅方向', cogOk: 'バランス良好', cogWarn: '偏りに注意', createJob: 'この積付で作業を作成', maxW: '上に載る重量', maxH: '積み上げ高さ', maxWHint: 'この貨物の上に載せられる最大重量(kg)。空欄で無制限', maxHHint: 'この貨物の上にさらに積める高さ(cm)。空欄で無制限', gap: '積付の余裕', gapHint: 'エアバッグ・合板など貨物間の隙間(cm)。各貨物の縦横に反映', free: '余裕', axisH: '高さ' },
  role: '事務所管理者', signOut: 'ログアウト', menu: 'メニュー',
  titles: { home: '進行中の作業', new: '作業を登録', export: '輸出', import: '輸入', stock: '保管中の貨物', delivery: '配送・受領書', customers: '取引先', reports: '発行済みレポート', sample: '見本を送る', members: 'メンバー', deleted: '削除した作業', review: '写真の確認', report: '発行したレポート' },
  subs: {
    home: 'まだレポートを発行していない作業です。CUT や搬入期限の近い順に並びます。', new: '登録すると、荷主や倉庫へ送る撮影リンクと依頼文ができます。',
    export: '入荷検品から、空港・CFS への搬出やバンニングまで。', import: 'デバンニングや入荷から、配送車への積込まで。', stock: '入荷検品が済み、まだ出荷していない貨物です。保管の長い順に並びます。', delivery: 'ドライバーに頼んだ配達です。期限を過ぎた書類、確認が必要な書類、まだ届いていない書類の順に並びます。', customers: '検品や撮影を依頼する荷主・倉庫です。', reports: 'お客様・代理店へ送ったレポートです。', sample: 'お客様や倉庫へ ConCheck を案内するときに使います。貨物はすべて架空です。', members: 'この会社の作業を見て、変更できる方です。', deleted: '削除したときに自動で残る記録です。レポートを送った作業は削除できません。',
  },
  newJob: '作業を登録', loading: '読み込み中…',
  common: { cancel: 'キャンセル', save: '保存', edit: '修正', delete: '削除', add: '追加', confirm: '確認', close: '閉じる' },
  board: {
    search: '番号・取引先・品名・便名で検索', date: '作業日', clearDate: '日付を解除',
    filters: { all: 'すべて', waiting: '未着手', shooting: '作業中', review: '確認待ち', done: '発行済み', damage: '異常あり' },
    col: { cut: '期限', container: '番号', customer: '取引先', cargo: '貨物・便', stage: '工程', status: '状態' },
    status: { waiting: '未着手', shooting: '作業中', review: '確認待ち', done: '発行済み', damage: '異常' },
    noMatch: '条件に合う作業がありません。', hint: 'コンテナ・取引先を押すと検品画面へ移動します。',
    editName: '担当者名', editContact: '担当者の連絡先', editDate: '作業日',
    empty: '作業がありません', emptyOpen: '進行中の作業はありません', emptyHint: '作業を登録すると、ここに並びます。',
    plan: '計画', delTitle: '作業の削除', delMsg: 'この作業と写真・リンクを削除しますか。削除した記録は「削除した作業」に残ります。', delSent: 'レポートを送った作業は削除できません。見せるのを止めるときは、レポートを開いて「リンクを無効化」を押してください。', delFailed: '削除できませんでした。通信を確認してもう一度お試しください。',
    deleted: '作業を削除しました。', saved: '保存しました。', saveFailed: '保存できませんでした。通信を確認してもう一度お試しください。',
  },
  create: {
    customer: '依頼先(荷主・倉庫)', type: '業務の流れ', template: '撮影項目', container: 'コンテナ番号', containerPh: '例: TCLU1234567。複数はカンマ区切り', control: '管理番号', controlPh: '例: 入庫番号・注文番号。複数はカンマ区切り',
    cargoName: '品名', cargoQty: '個数(予定)', cargoUnit: '単位', cargoUnitPh: '例: CT、PLT', count: '本数', undecided: 'コンテナ番号がまだ決まっていない', undecidedHint: '番号とシール番号は、現場の方が撮影画面から入力します。',
    badDigit: (n: string) => `${n} はチェックデジットが合いません。番号をご確認ください。`, failed: '登録できませんでした。通信を確認してもう一度お試しください。', requestHead: '依頼文', requestSubject: '【撮影のお願い】',
    plan: '積付計画から引き継ぎ', planClear: '消す', planHint: '仮番号は実際のコンテナ番号に置き換えてください。',
    containerHint: '番号を1つ以上入力してください。', needPhotos: '必要な写真', unit: '枚',
    workDate: '作業日', assigneeName: '担当者名', assigneeContact: '担当者の連絡先', assigneeEmail: '担当者のメールアドレス', submit: '登録してリンクを発行',
    noCustomer: '先に取引先を登録してください。', manageCustomers: '取引先の管理へ',
    successTitle: 'リンクを発行しました',
    containerNo: '番号', scan: '現場でスキャン', sendWorker: 'リンクだけを送る', oneMore: '続けて登録', toBoard: '作業一覧へ', issued: 'リンクを発行しました。',
  },
  customer: {
    add: '取引先を追加', edit: '取引先を修正', name: '取引先名', contact: '担当者', phone: '電話番号', email: 'メールアドレス',
    empty: '登録された取引先がありません', emptyHint: '下から最初の取引先を追加してください。', noContact: '連絡先なし',
    nameRequired: '取引先名を入力してください。', delTitle: '取引先の削除', delMsg: (n: string) => `「${n}」を削除しますか。`,
    blocked: 'この取引先で作成した作業があるため削除できません。', added: '取引先を追加しました。', updated: '取引先を修正しました。', deleted: '取引先を削除しました。',
  },
  reports: { empty: '発行されたレポートがありません', emptyHint: '写真を確認して「レポート発行」を押すと、ここに並びます。', col: { container: '番号', customer: '取引先', type: '作業種別' }, open: 'レポートを見る', done: '損傷なし', damage: '損傷' },
  preview: { head: '撮影する方に見える内容', type: '業務の流れ', customer: '依頼先', carrier: '提出先', needPhotos: '必要な写真', unit: '枚', hint: 'リンクを開くと、この内容と撮影する箇所の図が表示されます。' },
  review: {
    back: '一覧へ戻る', reviewBack: '写真の確認へ戻る', summary: '写真のそろい具合', rate: 'そろいました', reminderHead: '催促の文面', reminderSubject: '【再送】撮影のお願い', captured: '撮影完了', missing: '不足', damage: '損傷', unit: '枚',
    publish: 'レポート発行', publishing: '発行中…', viewReport: '発行したレポートを見る', published: 'レポートを発行しました', pdf: 'PDF ダウンロード',
    kicker: '作業写真レポート', verified: '確認済み', verifiedSub: 'MTL Japan', rateT: '完了率', photos: '写真', damageT: '損傷', seal: 'シール番号',
    publishedBy: '発行', locked: '発行時点の写真で固定', shareViewer: 'お客様・代理店へ送る',
    revoke: 'リンクを無効化', revokeTitle: 'リンクの無効化', revokeMsg: '受取側のリンクを無効にします。受け取った方は以後閲覧できません。無効にしますか。', revoked: 'リンクを無効にしました。',
    aiRun: '番号と写真を照合', aiTitle: '照合結果', aiRunning: '照合中…', aiNumber: '番号', aiSeal: 'シール', aiMatch: '一致', aiMismatch: '不一致', aiUnread: '判読できず', aiDamage: '損傷', aiNoDamage: 'なし', aiReshoot: '再撮影が必要', aiQualityOk: '品質良好', aiUnit: '枚', aiBlur: 'ぶれ', aiIllegible: '判読不可', aiSubject: '被写体が違う', aiFail: '照合できませんでした。写真を目で確認してください。',
    notCaptured: '未撮影', captured2: '撮影済み', missing2: '不足', damageSec: (n: number) => `損傷写真 · ${n}枚`, image: '画像',
    zoomAlt: '拡大画像', loadErr: '読み込めませんでした。通信を確認してもう一度お試しください。', retry: '再試行',
  },
};

export type AdminDict = typeof ja;
const AT: Record<AdminLang, AdminDict> = { ja };

// 言語は 'ja' 固定。切り替えは廃止したので setLang は何もしない。
// Provider と useLang を残すのは、呼び出し側の形を変えずに済ませるため。
const LangCtx = createContext<{ lang: AdminLang; setLang: (l: AdminLang) => void }>({ lang: 'ja', setLang: () => {} });

export function AdminLangProvider({ children }: { children: ReactNode }) {
  return <LangCtx.Provider value={{ lang: 'ja', setLang: () => {} }}>{children}</LangCtx.Provider>;
}

export const useLang = () => useContext(LangCtx);
export const useT = (): AdminDict => AT[useContext(LangCtx).lang];
