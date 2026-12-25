import { useState } from 'react';
import type { AuthDeps } from './session';
import { PageShell, Brand, Card, Button, Field, inputStyle } from '../ui/kit';
import { C, FONT } from '../ui/tokens';

export function Login({ deps }: { deps: AuthDeps }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null); setBusy(true);
    try { await deps.signIn(email, password); }
    catch { setError('ログインできません。ID とパスワードをご確認ください。'); }
    finally { setBusy(false); }
  }

  return (
    <PageShell>
      <div style={sx.top}>
        <Brand />
        <a href="/" style={sx.back}>ConCheck について</a>
      </div>

      <div style={sx.center}>
        <Card style={{ width: '100%', maxWidth: 380, padding: 28 }}>
          <div style={sx.title}>事務所ログイン</div>
          <div style={sx.sub}>撮影や閲覧だけの方は、届いたリンクを開いてください。ログインは不要です。はじめて事務所で使う方は、会社から届いた登録リンクを開いてください。</div>
          <form onSubmit={submit}>
            <Field label="ID またはメールアドレス">
              <input type="text" autoCapitalize="none" autoCorrect="off" spellCheck={false} style={inputStyle} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" />
            </Field>
            <Field label="パスワード">
              <input type="password" style={inputStyle} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
            </Field>
            {error && <div style={sx.error}>{error}</div>}
            <Button type="submit" disabled={busy} style={{ width: '100%', marginTop: 4 }}>
              {busy ? 'ログイン中…' : 'ログイン'}
            </Button>
          </form>
        </Card>
      </div>
    </PageShell>
  );
}

const sx = {
  top: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', maxWidth: 1040, margin: '0 auto', padding: '20px 24px' } as const,
  back: { fontFamily: FONT.sans, fontSize: 13, fontWeight: 700, color: C.text, textDecoration: 'none' } as const,
  center: { display: 'flex', flexDirection: 'column' as const, alignItems: 'center', gap: 18, padding: '6vh 24px 40px' } as const,
  title: { fontFamily: FONT.sans, fontSize: 20, fontWeight: 700, color: C.navy } as const,
  sub: { fontFamily: FONT.sans, fontSize: 13, color: C.text, margin: '4px 0 18px' } as const,
  error: { color: C.negative, fontSize: 13, margin: '0 0 10px' } as const,
};
