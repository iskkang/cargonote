import type { Progress } from '../domain/flows';
import { C } from './tokens';

/** 工程の並び。済んだ工程は塗り、いまの工程は枠、これからは薄く。 */
export function StageStrip({ progress }: { progress: Pick<Progress, 'stages' | 'current'> }) {
  return (
    <span style={{ display: 'inline-flex', flexWrap: 'wrap', gap: 3 }}>
      {progress.stages.map((s) => {
        const now = progress.current?.key === s.key;
        return (
          <span key={s.key} title={s.done ? '済み' : now ? 'いまの工程' : 'これから'}
            style={{ fontSize: 12, whiteSpace: 'nowrap', padding: '2px 7px', borderRadius: 3, border: `1px solid ${s.done ? C.teal : now ? C.navy : C.line}`, background: s.done ? C.teal : C.white, color: s.done ? C.white : now ? C.navy : C.muted, fontWeight: now ? 700 : 400 }}>
            {s.done ? '✓ ' : ''}{s.label}
          </span>
        );
      })}
    </span>
  );
}
