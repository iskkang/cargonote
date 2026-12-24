/** 端末ごとの LINE・メールの開き方。 */
export const isMobile = (nav: Pick<Navigator, 'userAgent' | 'maxTouchPoints'> = navigator): boolean =>
  /Android|iPhone|iPad|iPod/i.test(nav.userAgent) || (/Macintosh/.test(nav.userAgent) && nav.maxTouchPoints > 1);

const enc = encodeURIComponent;

/**
 * LINE の URL スキーム(line.me/R/)は iOS・Android 版だけの機能で、PC 版では開かない。
 * PC では LINE 公式のシェア画面(ブラウザ)を使う。こちらは URL を別に渡すため、本文からは抜く。
 */
export function lineHref(text: string, url: string, mobile: boolean): string {
  if (mobile) return `https://line.me/R/share?text=${enc(text)}`;
  const body = text.split('\n').filter((l) => l.trim() !== url).join('\n').trim();
  return `https://social-plugins.line.me/lineit/share?url=${enc(url)}&text=${enc(body)}`;
}

/** 海外で使われるアプリ。宛先は開いたアプリの中で選ぶ。 */
export const whatsappHref = (text: string) => `https://wa.me/?text=${enc(text)}`;
export function telegramHref(text: string, url: string): string {
  const body = text.split('\n').filter((l) => l.trim() !== url).join('\n').trim();
  return `https://t.me/share/url?url=${enc(url)}&text=${enc(body)}`;
}

/** Windows では長い mailto が開かないことがある。超えるときは題名とリンクだけを渡す。 */
const MAILTO_MAX = 1900;
export function mailHref(to: string, subject: string, text: string, url: string, mobile: boolean): { href: string; short: boolean } {
  const make = (b: string) => `mailto:${to}?subject=${enc(subject)}&body=${enc(b.replace(/\n/g, '\r\n'))}`;
  const full = make(text);
  return mobile || full.length <= MAILTO_MAX ? { href: full, short: false } : { href: make(`${subject}\n${url}`), short: true };
}
export const gmailHref = (to: string, subject: string, text: string) =>
  `https://mail.google.com/mail/?view=cm&fs=1&to=${enc(to)}&su=${enc(subject)}&body=${enc(text)}`;
