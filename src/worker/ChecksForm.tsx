import { useState } from 'react';
import { qtyDiff, type CheckItem, type Checks, type CheckValue, type Stage } from '../domain/flows';
import { Button } from '../ui/kit';
import { C, FONT } from '../ui/tokens';

/** 工程ごとの検品項目。判定は「問題なし/異常あり」の二択、異常のときだけ内容を書く。 */
export function ChecksForm({ stage, saved, draft, onDraft, onSave, expected, unit }: {
  stage: Stage; saved: Checks; draft: Checks; onDraft: (c: Checks) => void; onSave: (c: Checks) => Promise<void>;
  expected: number | null; unit: string | null;
}) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const val = (k: string) => draft[k] ?? saved[k];
  const set = (k: string, v: CheckValue) => { onDraft({ ...draft, [k]: v }); setMsg(null); };
  const dirty = Object.entries(draft).some(([k, v]) => (['v', 'note', 'kind', 'qty'] as const).some((f) => (v[f] ?? '') !== (saved[k]?.[f] ?? '')));

  async function save() {
    const out = Object.fromEntries(Object.entries(draft).map(([k, x]) => [k, { v: x.v.trim(), ...(x.v === 'ng' ? Object.fromEntries((['note', 'kind', 'qty'] as const).filter((f) => x[f]?.trim()).map((f) => [f, x[f]!.trim()])) : {}) }]));
    setBusy(true); setMsg(null);
    try { await onSave(out); setMsg({ ok: true, text: '保存しました。' }); }
    catch { setMsg({ ok: false, text: '保存できませんでした。電波の届く場所でもう一度押してください。' }); }
    finally { setBusy(false); }
  }
  const field = (c: CheckItem) => {
    const x = val(c.key);
    if (c.type === 'judge') return (
      <fieldset key={c.key} style={sx.set}>
        <legend style={sx.label}>{c.label}</legend>
        {c.hint && <div style={sx.hint}>{c.hint}</div>}
        <div style={{ display: 'flex', gap: 8 }}>
          {([['ok', '問題なし'], ['ng', '異常あり']] as const).map(([v, l]) => (
            <button key={v} type="button" aria-pressed={x?.v === v} onClick={() => set(c.key, { ...x, v })}
              style={{ ...sx.pick, ...(x?.v === v ? (v === 'ok' ? sx.ok : sx.ng) : {}) }}>{l}</button>
          ))}
        </div>
        {x?.v === 'ng' && (
          <div style={{ marginTop: 10 }}>
            {c.kinds && <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{c.kinds.map((k) => (
              <button key={k} type="button" aria-pressed={x.kind === k} onClick={() => set(c.key, { ...x, kind: k })} style={{ ...sx.kind, ...(x.kind === k ? sx.kindOn : {}) }}>{k}</button>
            ))}</div>}
            <input aria-label={`${c.label}の対象個数`} inputMode="numeric" value={x.qty ?? ''} placeholder="対象の個数(分かれば)" onChange={(e) => set(c.key, { ...x, qty: e.target.value.replace(/[^\d]/g, '').slice(0, 7) })} style={{ ...sx.input, marginTop: 8 }} />
          </div>
        )}
        {x?.v === 'ng' && <textarea aria-label={`${c.label}の内容`} rows={2} value={x.note ?? ''} placeholder="どこが、どのような状態か" onChange={(e) => set(c.key, { ...x, note: e.target.value })} style={{ ...sx.input, marginTop: 8 }} />}
      </fieldset>
    );
    const diff = c.type === 'qty' && expected != null && !!x?.v && Number(x.v) !== expected;
    return (
      <label key={c.key} style={{ ...sx.set, display: 'block' }}>
        <span style={sx.label}>{c.label}{c.type === 'qty' && unit ? `(${unit})` : ''}{c.optional ? '(任意)' : ''}</span>
        {c.type === 'qty' && expected != null && <div style={sx.hint}>予定は {expected}{unit ? ` ${unit}` : ''} です</div>}
        <input value={x?.v ?? ''} inputMode={c.type === 'qty' ? 'numeric' : undefined} placeholder={c.hint} autoComplete="off"
          onChange={(e) => set(c.key, { v: c.type === 'qty' ? e.target.value.replace(/[^\d]/g, '').slice(0, 7) : e.target.value.slice(0, 120) })} style={sx.input} />
        {diff && <div role="alert" style={{ ...sx.hint, color: C.negative, fontWeight: 700, marginTop: 6 }}>予定より {qtyDiff(Number(x!.v), expected as number)}です。数え直しても同じなら、このまま保存してください。</div>}
      </label>
    );
  };
  return (
    <div style={{ background: C.surfaceAlt, padding: 14, marginTop: 14, fontFamily: FONT.sans }}>
      {stage.checks.map(field)}
      {stage.checks.some((c) => val(c.key)?.v === 'ng') && <div style={{ ...sx.hint, color: C.negative, fontWeight: 700, margin: '0 0 12px' }}>異常のある箇所の接写を、下の「損傷・追加の写真」から1枚以上送ってください。</div>}
      <Button onClick={save} disabled={!dirty || busy} style={{ width: '100%', padding: 12 }}>{busy ? '保存しています' : '検品結果を保存'}</Button>
      {msg && <div role="status" style={{ fontSize: 13, marginTop: 8, color: msg.ok ? C.positive : C.negative }}>{msg.text}</div>}
    </div>
  );
}

const sx = {
  kind: { padding: '8px 12px', fontFamily: FONT.sans, fontSize: 14, border: `1px solid ${C.lineStrong}`, borderRadius: 4, background: C.white, color: C.textStrong, cursor: 'pointer' } as const,
  kindOn: { background: C.navy, border: `1px solid ${C.navy}`, color: C.white } as const,
  set: { border: 0, margin: '0 0 16px', padding: 0, minWidth: 0 } as const,
  label: { fontSize: 14, fontWeight: 700, padding: 0 } as const,
  hint: { fontSize: 12.5, color: C.text, margin: '2px 0 0' } as const,
  pick: { flex: 1, marginTop: 7, padding: '11px 8px', fontFamily: FONT.sans, fontSize: 15, fontWeight: 700, border: `1px solid ${C.lineStrong}`, borderRadius: 4, background: C.white, color: C.textStrong, cursor: 'pointer' } as const,
  ok: { background: C.positive, border: `1px solid ${C.positive}`, color: C.white } as const,
  ng: { background: C.negative, border: `1px solid ${C.negative}`, color: C.white } as const,
  input: { display: 'block', boxSizing: 'border-box' as const, width: '100%', marginTop: 6, padding: '11px 12px', fontSize: 16, fontFamily: FONT.sans, border: `1px solid ${C.lineStrong}`, borderRadius: 4, background: C.white, color: C.textStrong } as const,
};
