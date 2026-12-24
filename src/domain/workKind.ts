import type { WorkTypeTemplate } from './types';

/** 貨物の単位。コンテナ番号で追うか、管理番号で追うか。 */
export type WorkKind = 'container' | 'warehouse';

export const kindOf = (t: Pick<WorkTypeTemplate, 'anchorType'> | undefined): WorkKind =>
  !t || t.anchorType === 'container_no' ? 'container' : 'warehouse';

/** 依頼の時点でコンテナが決まっていないときの仮の番号。作業者が画面で実番号に置き換える。 */
export const PENDING_PREFIX = '番号未定';
export const isPendingNo = (no: string) => no.startsWith(PENDING_PREFIX);
export const pendingNos = (count: number): string[] =>
  Array.from({ length: Math.max(1, count) }, (_, i) => (count > 1 ? `${PENDING_PREFIX}(${i + 1}本目)` : PENDING_PREFIX));
