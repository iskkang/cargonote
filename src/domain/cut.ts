const WD = ['日', '月', '火', '水', '木', '金', '土'];
const parse = (ymd: string) => { const [y, m, d] = ymd.split('-').map(Number); return new Date(y, m - 1, d); };

/** 今日から CUT 日までの日数。当日は 0、過ぎていれば負。 */
export function daysUntil(ymd: string, now = new Date()): number {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((parse(ymd).getTime() - today.getTime()) / 86400000);
}

/** 2027-01-08 → 1/8(金) */
export function shortDate(ymd: string): string {
  const d = parse(ymd);
  return `${d.getMonth() + 1}/${d.getDate()}(${WD[d.getDay()]})`;
}

export function cutText(ymd: string, now = new Date()): string {
  const n = daysUntil(ymd, now);
  return n < 0 ? 'CUT 済み' : n === 0 ? '本日 CUT' : n === 1 ? '明日 CUT' : `あと${n}日`;
}

/** 写真がそろっていない作業を目立たせる基準: 2日前から。 */
export const isUrgent = (ymd: string | null, now = new Date()): boolean => !!ymd && daysUntil(ymd, now) <= 2;
