import { shortDate } from './cut';
import type { Flow } from './flows';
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
