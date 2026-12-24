import { useEffect, useState } from 'react';
import type { AdminRepo, WorkOrderSummary } from './repo';
import type { WorkKind } from '../domain/workKind';
import { cutText, isUrgent, shortDate } from '../domain/cut';
import { Badge, EmptyState, Button, Field, Skeleton, inputStyle } from '../ui/kit';
import { useConfirm, useToast } from '../ui/overlays';
import { useIsMobile } from '../ui/useIsMobile';
import { useT } from './i18n';
import { C } from '../ui/tokens';

type Edit = { id: string; assigneeName: string; assigneeContact: string; workDate: string; bookingNo: string; vessel: string; cutDate: string };
export type StatusKey = 'waiting' | 'shooting' | 'review' | 'done';
export type StatusTone = 'neutral' | 'caution' | 'positive' | 'negative';

/** 作業の段階。損傷は段階ではないので、別の印として出す。 */
export function boardStatus(s: WorkOrderSummary): { label: StatusKey; tone: StatusTone } {
  if (s.order.status === 'published') return { label: 'done', tone: 'neutral' };
  if (s.requiredCount > 0 && s.capturedCount >= s.requiredCount) return { label: 'review', tone: 'positive' };
  if (s.capturedCount > 0) return { label: 'shooting', tone: 'neutral' };
  return { label: 'waiting', tone: 'caution' };
}

/** CUT の近い順。CUT が無いものは作業日、それも無ければ最後。 */
export function sortByCut(rows: WorkOrderSummary[]): WorkOrderSummary[] {
  const key = (s: WorkOrderSummary) => s.order.cutDate || s.order.workDate || '9999';
  return [...rows].sort((a, b) => key(a).localeCompare(key(b)));
}

export function WorkOrderBoard({ repo, onSelect, kind, openOnly, onNew }: {
  repo: AdminRepo; onSelect?: (id: string) => void; kind?: WorkKind; openOnly?: boolean; onNew?: () => void;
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

  async function remove(s: WorkOrderSummary) {
    const ok = await confirm({
      title: t.board.delTitle, message: s.order.status === 'published' ? t.board.delPublished : t.board.delMsg,
      confirmLabel: t.common.delete, danger: true,
    });
    if (!ok) return;
    await repo.deleteWorkOrder(s.order.id);
    reload();
    toast(t.board.deleted, 'positive');
  }
  function startEdit({ order: o }: WorkOrderSummary) {
    setEdit({ id: o.id, assigneeName: o.assigneeName ?? '', assigneeContact: o.assigneeContact ?? '', workDate: o.workDate ?? '', bookingNo: o.bookingNo ?? '', vessel: o.vessel ?? '', cutDate: o.cutDate ?? '' });
  }
  async function save() {
    if (!edit) return;
    try {
      await repo.updateWorkOrder(edit.id, {
        assigneeName: edit.assigneeName, assigneeContact: edit.assigneeContact, workDate: edit.workDate || null,
        bookingNo: edit.bookingNo.trim() || null, vessel: edit.vessel.trim() || null, cutDate: edit.cutDate || null,
      });
    } catch { toast(t.board.saveFailed, 'negative'); return; }
    setEdit(null);
    reload();
    toast(t.board.saved, 'positive');
  }

  if (loading) return <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>{[0, 1, 2, 3].map((i) => <Skeleton key={i} height={52} />)}</div>;
  if (failed) return <EmptyState title={t.review.loadErr} action={<Button onClick={() => { setLoading(true); reload(); }}>{t.review.retry}</Button>} />;

  const rows = sortByCut(all.filter((r) => (!kind || r.kind === kind) && (!openOnly || r.order.status !== 'published')));
  if (rows.length === 0) {
    return <EmptyState title={openOnly ? t.board.emptyOpen : t.board.empty} hint={t.board.emptyHint} action={onNew && <Button onClick={onNew}>{t.newJob}</Button>} />;
  }

  const match = (r: WorkOrderSummary, f: typeof filter) => f === 'all' || (f === 'damage' ? r.damageCount > 0 : boardStatus(r).label === f);
  const filters = (['all', 'waiting', 'shooting', 'review', 'done', 'damage'] as const).filter((f) => !(openOnly && f === 'done'));
  const term = q.trim().toLowerCase();
  const shown = rows.filter((r) => match(r, filter) &&
    (!term || [r.containerNo, r.customerName, r.order.bookingNo, r.order.vessel].join(' ').toLowerCase().includes(term)));

  const input = (key: keyof Edit, label: string, type = 'text') => (
    <Field label={label}><input type={type} style={inputStyle} value={edit![key]} onChange={(e) => setEdit({ ...edit!, [key]: e.target.value })} /></Field>
  );
  const editForm = (s: WorkOrderSummary) => (
    <div style={sx.edit}>
      <div style={{ fontWeight: 700, marginBottom: 12 }}>{s.containerNo} / {s.customerName}</div>
      <div style={sx.editGrid}>
        {s.kind === 'container' && <>{input('bookingNo', t.create.booking)}{input('vessel', t.create.vessel)}{input('cutDate', t.create.cut, 'date')}</>}
        {input('workDate', t.board.editDate, 'date')}{input('assigneeName', t.board.editName)}{input('assigneeContact', t.board.editContact)}
      </div>
      <div style={{ display: 'flex', gap: 8 }}><Button onClick={save}>{t.common.save}</Button><Button variant="ghost" onClick={() => setEdit(null)}>{t.common.cancel}</Button></div>
    </div>
  );
  const status = (s: WorkOrderSummary) => {
    const b = boardStatus(s);
    return <span style={{ display: 'inline-flex', gap: 4, flexWrap: 'wrap' }}><Badge tone={b.tone} style={{ whiteSpace: 'nowrap' }}>{t.board.status[b.label]}</Badge>{s.damageCount > 0 && <Badge tone="negative" style={{ whiteSpace: 'nowrap' }}>{t.board.status.damage} {s.damageCount}</Badge>}</span>;
  };
  const cut = (s: WorkOrderSummary) => {
    const d = s.order.cutDate;
    if (!d) return { urgent: false, el: <span style={{ color: C.muted }}>—</span> };
    const urgent = isUrgent(d) && ['waiting', 'shooting'].includes(boardStatus(s).label);
    return { urgent, el: <><b>{shortDate(d)}</b>{s.order.status !== 'published' && <div className="wb-sub" style={urgent ? { color: C.negative, fontWeight: 700 } : undefined}>{cutText(d)}</div>}</> };
  };
  const ship = (s: WorkOrderSummary) => [s.order.vessel, s.order.bookingNo].filter(Boolean) as string[];
  const actions = (s: WorkOrderSummary) => (
    <span style={{ display: 'inline-flex', gap: 4 }}>
      <Button variant="ghost" onClick={() => startEdit(s)} style={sx.small}>{t.common.edit}</Button>
      <Button variant="ghost" onClick={() => remove(s)} style={sx.small}>{t.common.delete}</Button>
    </span>
  );

  return (
    <div>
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
            <thead><tr>
              {kind !== 'warehouse' && <th>{t.board.col.cut}</th>}<th>{t.board.col.container}</th><th>{t.board.col.customer}</th>
              {kind !== 'warehouse' && <th>{t.board.col.ship}</th>}<th>{t.board.col.date}</th><th>{t.board.col.progress}</th><th>{t.board.col.status}</th><th />
            </tr></thead>
            <tbody>
              {shown.map((s) => edit?.id === s.order.id
                ? <tr key={s.order.id} data-testid="wo-row"><td colSpan={8} style={{ padding: 0 }}>{editForm(s)}</td></tr>
                : (
                  <tr key={s.order.id} data-testid="wo-row">
                    {kind !== 'warehouse' && <td className={`wb-cut${cut(s).urgent ? ' urgent' : ''}`}>{cut(s).el}</td>}
                    <td><button type="button" className="wb-open" onClick={() => onSelect?.(s.order.id)}>{s.containerNo}</button><div className="wb-sub">{s.route ?? ''}{s.order.plannedContainerType ? ` / ${t.board.plan} ${s.order.plannedContainerType}×${s.order.plannedContainerCount}` : ''}</div></td>
                    <td>{s.customerName}{s.order.assigneeName && <div className="wb-sub">{s.order.assigneeName}</div>}</td>
                    {kind !== 'warehouse' && <td>{ship(s).length ? <>{ship(s)[0]}{ship(s)[1] && <div className="wb-sub">{ship(s)[1]}</div>}</> : <span style={{ color: C.muted }}>—</span>}</td>}
                    <td style={{ whiteSpace: 'nowrap' }}>{s.order.workDate ? shortDate(s.order.workDate) : <span style={{ color: C.muted }}>—</span>}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{s.capturedCount}/{s.requiredCount}</td>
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
                    <button type="button" className="wb-open" onClick={() => onSelect?.(s.order.id)}>{s.containerNo}</button>{status(s)}
                  </div>
                  <div className="wb-sub">{s.customerName}{ship(s).length ? ` / ${ship(s).join(' / ')}` : ''}</div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 10, fontSize: 13 }}>
                    <span>{s.order.cutDate ? <>CUT {shortDate(s.order.cutDate)} <span style={{ color: cut(s).urgent ? C.negative : C.text }}>{cutText(s.order.cutDate)}</span><br /></> : null}写真 {s.capturedCount}/{s.requiredCount}</span>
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
