import { shortDate } from './cut';
import { isPendingNo, type WorkKind } from './workKind';

export interface RequestInput {
  company: string; person: string | null; kind: WorkKind; nos: string[]; requiredCount: number;
  bookingNo: string | null; vessel: string | null; cutDate: string | null; warning: string | null; link: string;
}

const head = (i: RequestInput) => [i.company ? `${i.company}` : '', i.person ? `${i.person} 様` : 'ご担当者様'].filter(Boolean);
function facts(i: RequestInput): string[] {
  const nos = i.nos.filter((n) => !isPendingNo(n));
  return [
    i.bookingNo ? `Booking No.:${i.bookingNo}` : '',
    i.vessel ? `本船:${i.vessel}` : '',
    nos.length ? `${i.kind === 'container' ? 'コンテナ番号' : '管理番号'}:${nos.join('、')}` : '',
    i.cutDate ? `CY CUT:${shortDate(i.cutDate)}` : '',
  ].filter(Boolean);
}

/** 荷主・倉庫へ送る撮影依頼文。撮る側にも利点があることを先に書く。 */
export function buildRequest(i: RequestInput): string {
  const work = i.kind === 'container' ? 'バンニング' : '倉庫作業';
  return [
    ...head(i), '',
    'お世話になっております。', `${work}時の写真撮影をお願いいたします。`, '',
    ...facts(i), '',
    '下のリンクをスマートフォンで開くと、撮影する箇所が順に表示されます。', 'アプリの登録やログインは不要です。', i.link, '',
    `写真は${i.requiredCount}枚です。${i.kind === 'container' ? 'コンテナ番号とシール番号も同じ画面からお知らせいただけます。' : ''}`,
    i.cutDate ? `CY CUT が${shortDate(i.cutDate)}のため、搬入前までにお送りください。` : '',
    i.warning ? `※${i.warning}` : '',
    '', '到着地で破損や数量違いの申し出があった際に、出荷時の状態を示す記録としてお使いいただけます。', '',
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
    i.cutDate ? `CY CUT は${shortDate(i.cutDate)}です。` : '',
    'すでに作業がお済みの場合は、お手元の写真の有無だけでもお知らせください。', '',
    'よろしくお願いいたします。', 'MTL Japan',
  ].filter((l, n, a) => !(l === '' && a[n - 1] === '')).join('\n');
}
