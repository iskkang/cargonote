import { shortDate } from './cut';
import type { Flow } from './flows';
import type { ViewerManifest } from './viewer';
import { FREE_SLOT } from './review';
import { POD, isPod } from './pod';
import { isPendingNo, type WorkKind } from './workKind';

export interface RequestInput {
  company: string; person: string | null; kind: WorkKind; flow: Flow; cargo: string | null; nos: string[]; requiredCount: number;
  bookingNo: string | null; vessel: string | null; cutDate: string | null; warning: string | null; link: string;
}

const head = (i: RequestInput) => [i.company ? `${i.company}` : '', i.person ? `${i.person} 様` : 'ご担当者様'].filter(Boolean);
function facts(i: RequestInput): string[] {
  const nos = i.nos.filter((n) => !isPendingNo(n));
  return [
    i.bookingNo ? `${i.flow.reference}:${i.bookingNo}` : '',
    i.vessel && i.flow.carrier ? `${i.flow.carrier}:${i.vessel}` : '',
    i.cargo ? `貨物:${i.cargo}` : '',
    nos.length ? `${i.kind === 'container' ? 'コンテナ番号' : '管理番号'}:${nos.join('、')}` : '',
    i.cutDate ? `${i.flow.deadline}:${shortDate(i.cutDate)}` : '',
  ].filter(Boolean);
}

/** 荷主・倉庫へ送る撮影依頼文。撮る側にも利点があることを先に書く。 */
export function buildRequest(i: RequestInput): string {
  const van = i.flow.key === 'vanning';
  const names = i.flow.stages.map((s) => s.label).join('、');
  return [
    ...head(i), '',
    'お世話になっております。', van ? 'バンニング時の写真撮影をお願いいたします。' : `下記貨物の検品と写真撮影をお願いいたします(${names})。`, '',
    ...facts(i), '',
    '下のリンクをスマートフォンで開くと、撮影する箇所と確認する項目が表示されます。', 'アプリの登録やログインは不要です。', i.link, '',
    `写真は${van ? '' : '全工程で'}${i.requiredCount}枚です。${van ? '' : '工程ごとに日を分けて、同じリンクから続けられます。'}${i.kind === 'container' ? 'コンテナ番号とシール番号も同じ画面からお知らせいただけます。' : ''}`,
    i.cutDate && i.flow.group === 'export' ? `${i.flow.deadline}が${shortDate(i.cutDate)}のため、搬入前までにお送りください。` : '',
    i.warning ? `※${i.warning}` : '',
    '', 'あとから破損や数量違いの申し出があった際に、作業時の状態を示す記録としてお使いいただけます。', '',
    'よろしくお願いいたします。', 'MTL Japan',
  ].filter((l, n, a) => !(l === '' && a[n - 1] === '')).join('\n');
}

/** 「撮るだけ」の依頼文。項目の説明はせず、開いて撮れば届くことだけを伝える。 */
export function buildQuickRequest(i: RequestInput): string {
  return [
    ...head(i), '',
    'お世話になっております。', '下記貨物の写真撮影をお願いいたします。', '',
    ...facts(i), '',
    '下のリンクをスマートフォンで開いて、写真を撮るだけです。撮った写真は自動で届きます。', 'アプリの登録やログイン、送信の操作は不要です。', i.link, '',
    '貨物の全体、ラベル、傷んでいる箇所があればその部分をお撮りください。', '何枚でも、何回に分けてもかまいません。',
    i.cutDate && i.flow.group === 'export' ? `${i.flow.deadline}が${shortDate(i.cutDate)}のため、搬入前までにお願いいたします。` : '',
    i.warning ? `※${i.warning}` : '', '',
    'よろしくお願いいたします。', 'MTL Japan',
  ].filter((l, n, a) => !(l === '' && a[n - 1] === '')).join('\n');
}

/** 配送ドライバーへの依頼文。撮るものを2つだけ伝える。取引先名は書かない。 */
export function buildDriverRequest(i: Omit<RequestInput, 'person' | 'company'>): string {
  return [
    '配送ご担当者様', '',
    'お世話になっております。', '下記貨物の配達時に、写真の撮影をお願いいたします。', '',
    ...facts({ ...i, company: '', person: null, vessel: null, cutDate: i.flow.group === 'export' ? null : i.cutDate }), '',
    '下のリンクをスマートフォンで開き、次の2つを撮るだけです。', '1. 引き渡した荷物', '2. 受取サインの入った受領書', i.link, '',
    '撮った写真は自動で届きます。アプリの登録やログイン、送信の操作は不要です。', '傷や数量違いを指摘されたときは、同じ画面からその箇所もお撮りください。', '',
    'よろしくお願いいたします。', 'MTL Japan',
  ].join('\n');
}

/** まだ写真がそろっていない相手への確認。 */
export function buildReminder(i: RequestInput, missing: number): string {
  return [
    ...head(i), '',
    'お世話になっております。', `先日お願いした写真のうち、残り${missing}枚がまだ届いておりません。`, '',
    ...facts(i), '',
    '下のリンクから続きを撮影いただけます。', i.link, '',
        'すでに作業がお済みの場合は、お手元の写真の有無だけでもお知らせください。', '',
    'よろしくお願いいたします。', 'MTL Japan',
  ].filter((l, n, a) => !(l === '' && a[n - 1] === '')).join('\n');
}

const md = (iso: string) => { const d = new Date(iso); return `${d.getMonth() + 1}/${d.getDate()}`; };

/** 結果のお知らせ。リンクを開く前に、トーク画面だけで何の貨物がどうだったか分かるようにする。 */
export function buildReport(m: ViewerManifest, link: string): string {
  const photos = m.containers.flatMap((c) => c.photos);
  const many = m.containers.length > 1;
  const nos = m.containers.map((c) => c.containerNo).filter((n) => !isPendingNo(n));
  const seals = m.containers.map((c) => c.sealNo).filter(Boolean);
  const days = new Map<string, string>();
  for (const p of photos) if (p.stage && p.slotKey !== 'damage' && p.slotKey !== FREE_SLOT && !isPod(p.slotKey) && p.capturedAt && (days.get(p.stage) ?? '9') > p.capturedAt) days.set(p.stage, p.capturedAt);
  const shotDays = [...new Set(photos.filter((p) => p.slotKey === FREE_SLOT && p.capturedAt).map((p) => p.capturedAt as string).sort().map(md))];
  const checks = m.containers.flatMap((c) => (c.checks ?? []).map((r) => ({ ...r, no: c.containerNo })));
  const ng = checks.filter((r) => r.ng);
  const damage = photos.filter((p) => p.slotKey === 'damage').length;
  const pod = photos.filter((p) => isPod(p.slotKey));
  const doc = pod.filter((p) => p.slotKey === POD.doc && p.capturedAt).map((p) => p.capturedAt as string).sort().pop();
  const podNg = pod.filter((p) => p.slotKey === POD.ng).length;
  return [
    pod.length && pod.length === photos.length ? '【配達の記録】' : '【作業写真レポート】', [m.flowLabel, m.customer].filter(Boolean).join(' / '), '',
    ...[
    nos.length ? `番号:${nos.slice(0, 5).join('、')}${nos.length > 5 ? ` ほか${nos.length - 5}件` : ''}` : '',
    seals.length ? `シール:${seals.slice(0, 5).join('、')}${seals.length > 5 ? ` ほか${seals.length - 5}件` : ''}` : '',
    m.bookingNo ? `${m.referenceLabel ?? 'Booking No.'}:${m.bookingNo}` : '',
    m.vessel ? `${m.carrierLabel ?? '本船・次航'}:${m.vessel}` : '',
    m.cargo ? `貨物:${m.cargo}` : '',
    days.size ? `作業:${[...days].map(([s, d]) => `${s} ${md(d)}`).join('、')}` : '',
    shotDays.length ? `撮影日:${shotDays.join('、')}` : '',
    doc ? `受領書:${md(doc)} サイン済みの写真あり` : '',
    podNg ? `配達時の傷・数量違い:写真${podNg}枚` : '',
    `写真:${photos.length}枚${damage ? `(うち損傷・追加 ${damage}枚)` : ''}`,
    ng.length ? `検品:異常 ${ng.length}件` : checks.length ? '検品:異常なし' : '',
    ...ng.slice(0, 5).map((r) => `・${many ? `${r.no} ` : ''}${r.stage} ${r.label} ${r.value.replace('異常あり:', '')}`),
    ng.length > 5 ? `ほか${ng.length - 5}件はレポートをご覧ください。` : '',
    ].filter(Boolean),
    '', '写真と検品結果はこちら(ログイン不要)', link, '', 'MTL Japan',
  ].join('\n');
}
