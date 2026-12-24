import type { ReactNode } from 'react';
import { C, FONT } from './tokens';

export function SampleNote({ children }: { children: ReactNode }) {
  return <div role="note" style={{ background: '#FFF6DC', border: '1px solid #E5C76B', borderRadius: 4, padding: '10px 14px', margin: '0 0 14px', fontSize: 13.5, lineHeight: 1.6, color: C.navy, fontFamily: FONT.sans }}><b>見本</b> {children}</div>;
}
