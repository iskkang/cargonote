import type { WorkTypeTemplate } from './types';

/** コンテナ作業(バンニング)と倉庫作業(入荷・保管・出荷)。番号の種類で見分ける。 */
export type WorkKind = 'container' | 'warehouse';

export const kindOf = (t: Pick<WorkTypeTemplate, 'anchorType'> | undefined): WorkKind =>
  !t || t.anchorType === 'container_no' ? 'container' : 'warehouse';

export const KIND_LABEL: Record<WorkKind, string> = { container: 'コンテナ作業', warehouse: '倉庫作業' };

/** 依頼の時点でコンテナが決まっていないときの仮の番号。作業者が画面で実番号に置き換える。 */
export const PENDING_PREFIX = '番号未定';
export const isPendingNo = (no: string) => no.startsWith(PENDING_PREFIX);
export const pendingNos = (count: number): string[] =>
  Array.from({ length: Math.max(1, count) }, (_, i) => (count > 1 ? `${PENDING_PREFIX}(${i + 1}本目)` : PENDING_PREFIX));
