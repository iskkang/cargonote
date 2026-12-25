import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { isValidId, toLoginEmail } from './loginId';
import { PageShell, Brand, Card, Button, Field, inputStyle } from '../ui/kit';
import { C, FONT } from '../ui/tokens';

export interface JoinDeps {
  /** 使えるリンクなら会社名、使えないなら null。 */
  company(code: string): Promise<string | null>;
  /** joined: 登録してログインまで済んだ / taken: その ID は使われている */
  join(code: string, id: string, password: string): Promise<'joined' | 'taken'>;
}

export const defaultJoinDeps: JoinDeps = {
  async company(code) {
    const { data, error } = await supabase.rpc('invite_company', { p_code: code });
    if (error) throw new Error(error.message);
    return (data as string | null) ?? null;
  },
  async join(code, id, password) {
    const { data, error } = await supabase.auth.signUp({ email: toLoginEmail(id), password, options: { data: { invite: code } } });
    if (error) {
      if (error.code === 'user_already_exists' || /already registered/i.test(error.message)) return 'taken';
      throw error;
    }
    if (data.session) return 'joined';
    // 使用中の ID のとき、認証サーバーはエラーにせず、identities が空の応答を返す。
    if (data.user && !data.user.identities?.length) return 'taken';
    throw new Error('not signed in');
  },
};

/** 登録リンク(/join/:code)。ID とパスワードを決めると、その会社のメンバーになる。?id= で ID の候補を入れておける。 */
export function Join({ deps = defaultJoinDeps }: { deps?: JoinDeps }) {
  const { code = '' } = useParams();
  const [query] = useSearchParams();
  const nav = useNavigate();
  const [company, setCompany] = useState<string | null | undefined>();
  const [failed, setFailed] = useState(false);
  const [id, setId] = useState(query.get('id') ?? '');
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () => { setFailed(false); deps.company(code).then(setCompany).catch(() => setFailed(true)); };
  useEffect(load, [code, deps]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!isValidId(id)) return setError('ID は半角の英数字 3〜31 文字で入力してください。途中に . _ - も使えます。');
    if (password.length < 8) return setError('パスワードは 8 文字以上にしてください。');
    if (password !== again) return setError('確認用のパスワードが一致しません。');
    setError(null); setBusy(true);
    try {
      if (await deps.join(code, id, password) === 'taken') setError('この ID は使われています。別の ID を入力してください。');
      else nav('/admin', { replace: true });
    } catch (err) {
      const weak = (err as { code?: string }).code === 'weak_password';
      setError(weak ? 'このパスワードは推測されやすいため使えません。別のものにしてください。' : '登録できませんでした。通信を確認してもう一度お試しください。続くときは、リンクを送った方にご連絡ください。');
    } finally { setBusy(false); }
  }

  return (
    <PageShell>
      <div style={sx.top}><Brand /></div>
      <div style={sx.center}>
        <Card style={{ width: '100%', maxWidth: 380, padding: 28 }}>
          {failed ? <>
            <h1 style={sx.title}>読み込めませんでした</h1>
            <p style={sx.sub}>通信を確認してもう一度お試しください。</p>
            <Button onClick={load}>再読み込み</Button>
          </> : company === undefined ? <p style={sx.sub}>読み込み中…</p>
          : company === null ? <>
            <h1 style={sx.title}>このリンクは使えません</h1>
            <p style={sx.sub}>すでに登録に使われたか、期限が切れています。リンクを送った方に、新しいリンクをご依頼ください。</p>
            <a href="/admin" style={sx.link}>登録済みの方はログイン</a>
          </> : <>
            <h1 style={sx.title}>メンバー登録</h1>
            <p style={sx.sub}><b>{company}</b> のメンバーになります。ID とパスワードを決めてください。</p>
            <form onSubmit={submit}>
              <Field label="ID"><input type="text" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="username" style={inputStyle} value={id} onChange={(e) => setId(e.target.value)} /></Field>
              <Field label="パスワード(8 文字以上)"><input type="password" autoComplete="new-password" style={inputStyle} value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
              <Field label="もう一度入力"><input type="password" autoComplete="new-password" style={inputStyle} value={again} onChange={(e) => setAgain(e.target.value)} /></Field>
              {error && <div role="alert" style={sx.error}>{error}</div>}
              <Button type="submit" disabled={busy} style={{ width: '100%', marginTop: 4 }}>{busy ? '登録中…' : '登録する'}</Button>
            </form>
          </>}
        </Card>
      </div>
    </PageShell>
  );
}

const sx = {
  top: { maxWidth: 1040, margin: '0 auto', padding: '20px 24px' } as const,
  center: { display: 'flex', justifyContent: 'center', padding: '6vh 24px 40px' } as const,
  title: { fontFamily: FONT.sans, fontSize: 20, fontWeight: 700, color: C.navy, margin: 0 } as const,
  sub: { fontFamily: FONT.sans, fontSize: 14, lineHeight: 1.7, color: C.text, margin: '6px 0 18px' } as const,
  link: { fontFamily: FONT.sans, fontSize: 14, fontWeight: 700, color: C.teal } as const,
  error: { color: C.negative, fontSize: 13, margin: '0 0 10px' } as const,
};
