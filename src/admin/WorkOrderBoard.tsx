import { useEffect, useState } from 'react';
import type { AdminRepo, WorkOrderSummary } from './repo';
import type { FlowGroup } from '../domain/flows';
import { lateDeliveries, uncheckedDeliveries } from './DeliveryList';
import { isPendingNo } from '../domain/workKind';
import { cargoText } from '../domain/viewer';
import { StageStrip } from '../ui/StageStrip';
import { cutText, isUrgent, shortDate } from '../domain/cut';
import { Badge, EmptyState, Button, Field, Skeleton, inputStyle } from '../ui/kit';
import { useConfirm, useToast } from '../ui/overlays';
import { useIsMobile } from '../ui/useIsMobile';
import { useT } from './i18n';
import { C } from '../ui/tokens';

type Edit = { id: string; assigneeName: string; assigneeContact: string; workDate: string; bookingNo: string; vessel: string; cutDate: string; cargoName: string; cargoQty: string; cargoUnit: string };
export type StatusKey = 'waiting' | 'shooting' | 'review' | 'done';
export type StatusTone = 'neutral' | 'caution' | 'positive' | 'negative';

/** 作業の段階。損傷は段階ではないので、別の印として出す。 */
export function boardStatus(s: WorkOrderSummary): { label: StatusKey; tone: StatusTone } {
  if (s.order.status === 'published') return { label: 'done', tone: 'neutral' };
  if (!s.progress.current) return { label: 'review', tone: 'positive' };
  // 「撮るだけ」の写真が届いている作業は、事務所の確認を待っている。
  if (s.freeCount > 0) return { label: 'review', tone: 'positive' };
  if (s.capturedCount > 0 || s.progress.stages.some((x) => x.started)) return { label: 'shooting', tone: 'neutral' };
  return { label: 'waiting', tone: 'caution' };
}

/** CUT の近い順。CUT が無いものは作業日、それも無ければ最後。 */
export function sortByCut(rows: WorkOrderSummary[]): WorkOrderSummary[] {
  const key = (s: WorkOrderSummary) => s.order.cutDate || `9999${s.order.workDate ?? 'z'}`;
  return [...rows].sort((a, b) => key(a).localeCompare(key(b)));
}

export function WorkOrderBoard({ repo, onSelect, group, openOnly, onNew, onLate }: {
  repo: AdminRepo; onSelect?: (id: string) => void; group?: FlowGroup; openOnly?: boolean; onNew?: () => void; onLate?: () => void;
}) {
  const t = useT();
  const confirm = useConfirm();
  const toast = useToast();
  const isMobile = useIsMobile();
  const [all, setAll] = useState<WorkOrderSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [edit, setEdit] = useState<Edit | null>(null);
  const [filter, setFilter] = useState<StatusKey | 'all' | 'damage'>('all');
  const [q, setQ] = useState('');

  function reload() {
    repo.listWorkOrderSummaries().then((r) => { setAll(r); setFailed(false); }).catch(() => setFailed(true)).finally(() => setLoading(false));
  }
  useEffect(() => { setLoading(true); reload(); }, [repo]);
  // 現場から届いた写真を、開いたままの一覧にも反映する。
  useEffect(() => { const id = setInterval(() => { if (document.visibilityState === 'visible') reload(); }, 60000); return () => clearInterval(id); }, [repo]);

  async function remove(s: WorkOrderSummary) {
    if (s.issued) { toast(t.board.delSent, 'negative'); return; }
    if (!(await confirm({ title: t.board.delTitle, message: t.board.delMsg, confirmLabel: t.common.delete, danger: true }))) return;
    try { await repo.deleteWorkOrder(s.order.id); } catch (e) {
      toast(/sent job/.test(String(e)) ? t.board.delSent : t.board.delFailed, 'negative');
      reload();
      return;
    }
    reload();
    toast(t.board.deleted, 'positive');
  }
  function startEdit({ order: o }: WorkOrderSummary) {
    setEdit({ id: o.id, assigneeName: o.assigneeName ?? '', assigneeContact: o.assigneeContact ?? '', workDate: o.workDate ?? '', bookingNo: o.bookingNo ?? '', vessel: o.vessel ?? '', cutDate: o.cutDate ?? '', cargoName: o.cargoName ?? '', cargoQty: o.cargoQty?.toString() ?? '', cargoUnit: o.cargoUnit ?? '' });
  }
  async function save() {
    if (!edit) return;
    try {
      await repo.updateWorkOrder(edit.id, {
        assigneeName: edit.assigneeName, assigneeContact: edit.assigneeContact, workDate: edit.workDate || null,
        bookingNo: edit.bookingNo.trim() || null, vessel: edit.vessel.trim() || null, cutDate: edit.cutDate || null,
        cargoName: edit.cargoName.trim() || null, cargoQty: /^\d+$/.test(edit.cargoQty) ? Number(edit.cargoQty) : null, cargoUnit: edit.cargoUnit.trim() || null,
      });
    } catch { toast(t.board.saveFailed, 'negative'); return; }
    setEdit(null);
    reload();
    toast(t.board.saved, 'positive');
  }

  if (loading) return <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>{[0, 1, 2, 3].map((i) => <Skeleton key={i} height={52} />)}</div>;
  if (failed) return <EmptyState title={t.review.loadErr} action={<Button onClick={() => { setLoading(true); reload(); }}>{t.review.retry}</Button>} />;

  const late = onLate ? lateDeliveries(all) : [];
  const unchecked = onLate ? uncheckedDeliveries(all) : [];
  const alert = late.length + unchecked.length > 0 && (
    <div role="alert" style={{ ...sx.late, borderLeftColor: late.length ? C.negative : C.caution }}>
      <span>{late.length > 0 && <>配達書類の期限を過ぎた貨物が <b>{late.length}件</b> あります。</>}{unchecked.length > 0 && <>届いた書類の確認が必要な貨物が <b>{unchecked.length}件</b> あります。</>}</span>
      <Button variant="ghost" onClick={onLate} style={sx.small}>確認する</Button>
    </div>
  );
  const rows = sortByCut(all.filter((r) => (!group || r.flow.group === group) && (!openOnly || r.order.status !== 'published')));
  if (rows.length === 0) {
    return <>{alert}<EmptyState title={openOnly ? t.board.emptyOpen : t.board.empty} hint={t.board.emptyHint} action={onNew && <Button onClick={onNew}>{t.newJob}</Button>} /></>;
  }

  const match = (r: WorkOrderSummary, f: typeof filter) => f === 'all' || (f === 'damage' ? r.damageCount + r.progress.ngCount > 0 : boardStatus(r).label === f);
  const filters = (['all', 'waiting', 'shooting', 'review', 'done', 'damage'] as const).filter((f) => !(openOnly && f === 'done'));
  const term = q.trim().toLowerCase();
  const shown = rows.filter((r) => match(r, filter) &&
    (!term || [r.containerNo, r.customerName, r.order.bookingNo, r.order.vessel, r.order.cargoName, r.flow.label].join(' ').toLowerCase().includes(term)));

  const input = (key: keyof Edit, label: string, type = 'text') => (
    <Field label={label}><input type={type} style={inputStyle} value={edit![key]} onChange={(e) => setEdit({ ...edit!, [key]: e.target.value })} /></Field>
  );
  const editForm = (s: WorkOrderSummary) => (
    <div style={sx.edit}>
      <div style={{ fontWeight: 700, marginBottom: 12 }}>{s.containerNo} / {s.customerName}</div>
      <div style={sx.editGrid}>
        {input('bookingNo', s.flow.reference)}{s.flow.carrier && input('vessel', s.flow.carrier)}{input('cutDate', s.flow.deadline, 'date')}
        {input('cargoName', t.create.cargoName)}{input('cargoQty', t.create.cargoQty)}{input('cargoUnit', t.create.cargoUnit)}
        {input('workDate', t.board.editDate, 'date')}{input('assigneeName', t.board.editName)}{input('assigneeContact', t.board.editContact)}
      </div>
      <div style={{ display: 'flex', gap: 8 }}><Button onClick={save}>{t.common.save}</Button><Button variant="ghost" onClick={() => setEdit(null)}>{t.common.cancel}</Button></div>
    </div>
  );
  const status = (s: WorkOrderSummary) => {
    const b = boardStatus(s);
    return <span style={{ display: 'inline-flex', gap: 4, flexWrap: 'wrap' }}><Badge tone={b.tone} style={{ whiteSpace: 'nowrap' }}>{t.board.status[b.label]}</Badge>{s.damageCount + s.progress.ngCount > 0 && <Badge tone="negative" style={{ whiteSpace: 'nowrap' }}>{t.board.status.damage} {s.damageCount + s.progress.ngCount}</Badge>}</span>;
  };
  const cut = (s: WorkOrderSummary) => {
    const d = s.order.cutDate;
    if (!d) return { urgent: false, el: <span style={{ color: C.muted }}>—</span> };
    const urgent = isUrgent(d) && ['waiting', 'shooting'].includes(boardStatus(s).label);
    return { urgent, el: <><b>{shortDate(d)}</b>{s.order.status !== 'published' && <div className="wb-sub" style={urgent ? { color: C.negative, fontWeight: 700 } : undefined}>{cutText(d)}</div>}<div className="wb-sub">{s.flow.deadline}</div></> };
  };
  const shots = (s: WorkOrderSummary) => (s.flow.key === 'delivery' ? '' : s.freeCount ? `作業写真 ${s.freeCount}枚${s.capturedCount ? `、箇所別 ${s.capturedCount}枚` : ''}` : `写真 ${s.capturedCount}/${s.requiredCount}`) + (s.pod.doc || s.pod.cargo || s.flow.key === 'delivery' ? `${s.flow.key === 'delivery' ? '' : '、'}${s.pod.doc ? `受領書 ${s.pod.doc}枚` : '受領書待ち'}${s.order.needCmr ? (s.pod.missing.includes('cmr') ? '、CMR待ち' : `、CMR ${s.pod.cmr}枚`) : ''}${s.pod.unchecked.length ? '(確認が必要)' : ''}` : '');
  const name = (s: WorkOrderSummary) => (isPendingNo(s.containerNo) && s.order.bookingNo ? s.order.bookingNo : s.containerNo);
  const ship = (s: WorkOrderSummary) => [s.order.vessel, name(s) === s.order.bookingNo ? null : s.order.bookingNo].filter(Boolean) as string[];
  const actions = (s: WorkOrderSummary) => (
    <span style={{ display: 'inline-flex', gap: 4 }}>
      <Button variant="ghost" onClick={() => startEdit(s)} style={sx.small}>{t.common.edit}</Button>
      <Button variant="ghost" onClick={() => remove(s)} style={s.issued ? { ...sx.small, color: C.muted } : sx.small}>{t.common.delete}</Button>
    </span>
  );

  return (
    <div>
      {alert}
      <div style={sx.controls}>
        <div style={sx.filters}>
          {filters.map((f) => (
            <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)} style={{ ...sx.filter, ...(filter === f ? sx.filterOn : {}) }}>
              {t.board.filters[f]} {rows.filter((r) => match(r, f)).length}
            </button>
          ))}
        </div>
        <input style={sx.search} value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.board.search} aria-label={t.board.search} />
      </div>

      {shown.length === 0 && <div style={sx.noMatch}>{t.board.noMatch}</div>}

      {!isMobile && shown.length > 0 && (
        <div style={{ overflowX: 'auto' }}>
          <table className="wb-table">
            <thead><tr><th>{t.board.col.cut}</th><th>{t.board.col.container}</th><th>{t.board.col.customer}</th><th>{t.board.col.cargo}</th><th>{t.board.col.stage}</th><th>{t.board.col.status}</th><th /></tr></thead>
            <tbody>
              {shown.map((s) => edit?.id === s.order.id
                ? <tr key={s.order.id} data-testid="wo-row"><td colSpan={7} style={{ padding: 0 }}>{editForm(s)}</td></tr>
                : (
                  <tr key={s.order.id} data-testid="wo-row">
                    <td className={`wb-cut${cut(s).urgent ? ' urgent' : ''}`}>{cut(s).el}</td>
                    <td><button type="button" className="wb-open" onClick={() => onSelect?.(s.order.id)}>{name(s)}</button><div className="wb-sub">{s.flow.key === 'vanning' && s.route ? `${s.flow.label}(${s.route})` : s.flow.label}</div></td>
                    <td>{s.customerName}{s.order.assigneeName && <div className="wb-sub">{s.order.assigneeName}</div>}</td>
                    <td>{cargoText(s.order) ?? (ship(s).length ? null : <span style={{ color: C.muted }}>—</span>)}{ship(s).map((x) => <div key={x} className="wb-sub">{x}</div>)}</td>
                    <td><StageStrip progress={s.progress} /><div className="wb-sub">{shots(s)}</div></td>
                    <td>{status(s)}</td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{actions(s)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}

      {isMobile && shown.length > 0 && (
        <div style={{ background: C.white, border: `1px solid ${C.line}` }}>
          {shown.map((s, i) => (
            <div key={s.order.id} data-testid="wo-row" style={{ borderTop: i ? `1px solid ${C.line}` : 0, borderLeft: `4px solid ${cut(s).urgent ? C.negative : 'transparent'}` }}>
              {edit?.id === s.order.id ? editForm(s) : (
                <div style={{ padding: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                    <button type="button" className="wb-open" onClick={() => onSelect?.(s.order.id)}>{name(s)}</button>{status(s)}
                  </div>
                  <div className="wb-sub">{[s.flow.label, s.customerName, cargoText(s.order)].filter(Boolean).join(' / ')}</div>
                  <div style={{ marginTop: 8 }}><StageStrip progress={s.progress} /></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 10, fontSize: 13 }}>
                    <span>{s.order.cutDate ? <>{s.flow.deadline} {shortDate(s.order.cutDate)} <span style={{ color: cut(s).urgent ? C.negative : C.text }}>{cutText(s.order.cutDate)}</span><br /></> : null}{shots(s)}</span>
                    {actions(s)}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const sx = {
  late: { display: 'flex', flexWrap: 'wrap' as const, justifyContent: 'space-between', alignItems: 'center', gap: 10, padding: '10px 14px', marginBottom: 14, background: C.white, borderLeft: '4px solid', fontSize: 14.5 } as const,
  controls: { display: 'flex', gap: 12, alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, flexWrap: 'wrap' as const } as const,
  search: { ...inputStyle, width: 280, maxWidth: '100%' } as const,
  filters: { display: 'flex', flexWrap: 'wrap' as const, gap: 4 } as const,
  filter: { font: 'inherit', fontSize: 13, padding: '7px 11px', borderRadius: 4, border: '1px solid transparent', background: 'transparent', color: C.text, cursor: 'pointer' } as const,
  filterOn: { background: C.white, border: `1px solid ${C.lineStrong}`, color: C.navy, fontWeight: 700 } as const,
  edit: { padding: 16, background: C.surfaceAlt } as const,
  editGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0 16px' } as const,
  noMatch: { padding: '24px 16px', textAlign: 'center' as const, fontSize: 13, color: C.text } as const,
  small: { padding: '4px 9px', fontSize: 12, fontWeight: 400 } as const,
};
