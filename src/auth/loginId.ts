/** 会社に渡すログイン ID。認証はメールアドレスで行うため、@ のない ID にはこの宛先を付けて扱う。 */
export const ID_DOMAIN = 'id.mtlship.com';

export function toLoginEmail(input: string): string {
  const v = input.normalize('NFKC').trim().toLowerCase();
  return !v || v.includes('@') ? v : `${v}@${ID_DOMAIN}`;
}

/** 画面に出す名前。ID のアカウントは ID だけ、メールのアカウントはメールアドレスのまま。 */
export function toDisplayId(email: string): string {
  const tail = `@${ID_DOMAIN}`;
  return email.endsWith(tail) ? email.slice(0, -tail.length) : email;
}

/** 登録できる ID の形。DB の check_invite と同じ規則。 */
export function isValidId(input: string): boolean {
  return /^[a-z0-9][a-z0-9._-]{2,30}$/.test(input.normalize('NFKC').trim().toLowerCase());
}
