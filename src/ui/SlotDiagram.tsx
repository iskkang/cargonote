import type { ReactNode } from 'react';
import { C } from './tokens';

/**
 * 撮影する構図の線画。文字を読まなくても、どこから何を撮るかが分かるようにする。
 * 紹介ページと撮影画面で同じ絵を使う。緑の部分が「写っていてほしい箇所」。
 */
const K = C.navy;
const T = C.tealBright;
const L = { fill: 'none', stroke: K, strokeWidth: 1.6, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;
const box = (x: number, y: number, w: number, h: number, k?: string) => (
  <g key={k ?? `${x}-${y}`}><rect x={x} y={y} width={w} height={h} fill="#fff" stroke={K} strokeWidth={1.4} /><path d={`M${x + w / 2 - 2} ${y}v5M${x + w / 2 + 2} ${y}v5`} stroke={K} strokeWidth={0.9} /></g>
);

/** 後ろから見たコンテナの枠。 */
const Frame = ({ children }: { children?: ReactNode }) => (
  <><rect x="32" y="10" width="56" height="58" fill="#fff" stroke={K} strokeWidth={2} />{children}<path d="M26 72h68" {...L} strokeWidth={1.2} /></>
);
const Inside = () => <path d="M32 10l13 11h30l13-11M32 68l13-10h30l13 10M45 21v37M75 21v37" {...L} strokeWidth={1.1} />;
const OpenL = () => <path d="M32 10L12 15v58l20-5" {...L} fill="#fff" />;
const OpenR = ({ no = true }: { no?: boolean }) => (
  <><path d="M88 10l20 5v58l-20-5" {...L} fill="#fff" />{no && <path d="M92 18l12 3v6l-12-3z" fill={T} />}</>
);
const Closed = ({ side }: { side: 'l' | 'r' }) => {
  const x = side === 'l' ? 32 : 60;
  return <><rect x={x} y="10" width="28" height="58" fill="#fff" stroke={K} strokeWidth={1.8} />
    <path d={`M${x + 8} 13v52M${x + 20} 13v52M${x + 8} 46h7M${x + 20} 46h-7`} {...L} strokeWidth={1.3} />
    {side === 'r' && <rect x={x + 6} y="17" width="16" height="6" fill={T} />}</>;
};
const FullLoad = () => <>{[0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => box(35 + c * 17, 17 + r * 17, 16, 16, `${r}${c}`)))}</>;
const Pallet = ({ x = 36, y = 60, w = 48 }: { x?: number; y?: number; w?: number }) => <path d={`M${x} ${y}h${w}M${x} ${y + 6}h${w}M${x + 2} ${y}v6M${x + w / 2} ${y}v6M${x + w - 2} ${y}v6`} {...L} />;

const ART: Record<string, ReactNode> = {
  damage: <><path d="M38 26l24-12 24 12v24l-9 5-3 8-12 5-24-12z" {...L} fill="#fff" /><path d="M38 26l24 12 24-12M62 38v30" {...L} /><path d="M86 50l-9 5-3 8M78 46l-2 9M70 58l7-3" stroke={T} strokeWidth={2.6} fill="none" /><circle cx="77" cy="55" r="14" fill="none" stroke={T} strokeWidth={2} strokeDasharray="4 3" /></>,
  empty: <><Frame><Inside /></Frame><OpenL /><OpenR /></>,
  half: <><Frame><Inside />{[0, 1].flatMap((r) => [0, 1].map((c) => box(47 + c * 13, 33 + r * 13, 12, 12, `h${r}${c}`)))}</Frame><OpenL /><OpenR /></>,
  full: <><Frame><FullLoad /></Frame><OpenL /><OpenR /></>,
  shoring: <><Frame><FullLoad /><path d="M33 26h54M33 50h54M46 12v55M74 12v55" stroke={T} strokeWidth={4} /></Frame><OpenL /><OpenR /></>,
  one_door: <><Frame><FullLoad /></Frame><OpenL /><Closed side="r" /></>,
  sealed: <><Frame /><Closed side="l" /><Closed side="r" /><circle cx="73" cy="46" r="7" fill="none" stroke={T} strokeWidth={2.4} /></>,
  seal: <><path d="M44 8v66M76 8v66" {...L} strokeWidth={5} stroke={C.lineStrong} /><path d="M44 30h32v10H44z" {...L} fill="#fff" /><path d="M60 26v24" {...L} strokeWidth={4} /><rect x="42" y="50" width="36" height="15" fill={T} /><path d="M47 57.500h26" stroke="#fff" strokeWidth={3} strokeDasharray="3 2" /></>,
  csc: <><rect x="28" y="14" width="64" height="52" fill="#fff" stroke={K} strokeWidth={2} /><rect x="33" y="19" width="54" height="9" fill={T} /><path d="M35 36h50M35 43h50M35 50h34M35 57h42" {...L} strokeWidth={1.3} /><circle cx="31.5" cy="17.5" r="1.2" fill={K} /><circle cx="88.5" cy="62.5" r="1.2" fill={K} /></>,
  dv_closed: <><Frame /><Closed side="l" /><Closed side="r" /></>,
  dv_open: <><Frame><FullLoad /><rect x="33" y="13" width="54" height="54" fill="none" stroke={T} strokeWidth={3} /></Frame><OpenL /><OpenR no={false} /></>,
  dv_empty: <><Frame><path d="M34 67l12-8h28l12 8z" fill={T} /><Inside /></Frame><OpenL /><OpenR no={false} /></>,
  wh_arrival: <><path d="M36 24l24-10 24 10v30L60 66 36 54z" {...L} fill="#fff" /><path d="M36 24l24 10 24-10M60 34v32" {...L} /><path d="M42 41l12 5v7l-12-5z" fill={T} /><path d="M26 72h68" {...L} strokeWidth={1.2} /></>,
  wh_quantity: <>{[0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => box(37 + c * 15.5, 13 + r * 15.5, 15, 15, `q${r}${c}`)))}<Pallet /><path d="M91 13v46M88 13h6M88 59h6M37 7h46M37 4v6M83 4v6" stroke={T} strokeWidth={2} /></>,
  wh_label: <><rect x="26" y="10" width="68" height="58" fill="#fff" stroke={K} strokeWidth={2} /><rect x="38" y="22" width="44" height="32" fill="#fff" stroke={T} strokeWidth={2.6} /><path d="M44 30h32M44 37h22M44 46h28" {...L} /></>,
  wh_stored: <><path d="M26 8v66M94 8v66M26 32h68M26 66h68" {...L} strokeWidth={2.4} />{box(33, 15, 17, 17)}{box(52, 15, 17, 17)}{box(33, 49, 17, 17)}{box(52, 49, 17, 17)}{box(71, 49, 17, 17)}<rect x="72" y="35" width="18" height="7" fill={T} /></>,
  wh_out: <>{[0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => box(37 + c * 15.5, 13 + r * 15.5, 15, 15, `o${r}${c}`)))}<Pallet /><path d="M37 21h46M37 36h46M37 51h46" stroke={T} strokeWidth={3} /></>,
  pod_cargo: <><path d="M22 72V14h36v58" {...L} fill="#fff" /><path d="M52 44v5" {...L} strokeWidth={2.4} />{box(66, 38, 16, 16)}{box(83, 38, 16, 16)}{box(66, 55, 16, 16)}{box(83, 55, 16, 16)}<path d="M62 33h41v41H62z" fill="none" stroke={T} strokeWidth={2.4} /><path d="M12 74h96" {...L} strokeWidth={1.2} /></>,
  pod_doc: <><path d="M36 6h48v68H36z" {...L} fill="#fff" strokeWidth={2} /><path d="M43 16h22M43 25h34M43 32h34M43 39h26" {...L} strokeWidth={1.3} /><path d="M54 50h24v16H54z" fill="#fff" stroke={T} strokeWidth={2.4} /><path d="M58 60c3-8 5-6 4-1s4-7 5-2 3 2 7-1" {...L} /></>,
  wh_loaded: <><rect x="16" y="14" width="66" height="44" fill="#fff" stroke={K} strokeWidth={2} /><path d="M82 28h14l8 12v18H82z" {...L} fill="#fff" /><circle cx="32" cy="62" r="6" fill="#fff" stroke={K} strokeWidth={2} /><circle cx="92" cy="62" r="6" fill="#fff" stroke={K} strokeWidth={2} />{box(21, 37, 17, 17)}{box(40, 37, 17, 17)}{box(59, 37, 17, 17)}<path d="M20 33l58 6" stroke={T} strokeWidth={3} /></>,
};

ART.dv_seal = ART.seal;
ART.pod_ng = ART.damage;
ART.pod_cmr = ART.pod_doc;

export function SlotDiagram({ slotKey, width = 120, title }: { slotKey: string; width?: number | string; title?: string }) {
  const art = ART[slotKey];
  if (!art) return null;
  return (
    <svg viewBox="8 2 104 76" width={width} role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true} style={{ display: 'block', height: 'auto', flexShrink: 0 }}>{art}</svg>
  );
}
