import { CheckerRequest } from './CheckerRequest';
import { useEffect, useState } from 'react';
import { iso6346Valid } from '../domain/iso6346';
import { buildQuickRequest, buildRequest } from '../domain/requestText';
import { FLOWS, FLOW_ORDER, GROUP_LABEL, flowOf, type FlowGroup, type FlowKey } from '../domain/flows';
import { cargoText } from '../domain/viewer';
import { kindOf, pendingNos, type WorkKind } from '../domain/workKind';
import { SendTo, type Receiver } from '../ui/SendTo';
import { RequestChoice } from '../ui/RequestChoice';
import { DriverRequest } from './DriverRequest';
import type { RequestInput } from '../domain/requestText';
import type { AdminRepo } from './repo';
import type { LoadPlan } from './loadPlan';
import type { Customer, WorkTypeTemplate } from '../domain/types';
import { Field, Button, Select, inputStyle } from '../ui/kit';
import { useToast } from '../ui/overlays';
import { useT } from './i18n';
import { C, FONT } from '../ui/tokens';
import type { WorkOrderPreviewData } from './WorkOrderPreview';

export function CreateWorkOrder({ repo, onCreated, onManageCustomers, onPreviewChange, onDone, plan, onClearPlan, defaultFlow }: {
  repo: AdminRepo; onCreated?: () => void; onManageCustomers?: () => void;
  onPreviewChange?: (p: WorkOrderPreviewData) => void; onDone?: () => void;
  defaultFlow?: FlowKey; plan?: LoadPlan | null; onClearPlan?: () => void;
}) {
  const t = useT();
  const toast = useToast();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [templates, setTemplates] = useState<WorkTypeTemplate[]>([]);
  const [customerId, setCustomerId] = useState('');
  const [templateId, setTemplateId] = useState('');
  const [containerNo, setContainerNo] = useState('');
  const [workDate, setWorkDate] = useState('');
  const [assigneeName, setAssigneeName] = useState('');
  const [assigneeContact, setAssigneeContact] = useState('');
  const [assigneeEmail, setAssigneeEmail] = useState('');
  const [created, setCreated] = useState<{ containerNo: string; customer: string; route: string | null; requiredCount: number; link: string; request: string; quickLink: string; quickRequest: string; email: string; orderId: string; info: Omit<RequestInput, 'link'> } | null>(null);
  const [to, setTo] = useState<Receiver>('worker');
  const [cargoName, setCargoName] = useState('');
  const [cargoQty, setCargoQty] = useState('');
  const [cargoUnit, setCargoUnit] = useState('');
  const [bookingNo, setBookingNo] = useState('');
  const [vessel, setVessel] = useState('');
  const [cutDate, setCutDate] = useState('');
  const [undecided, setUndecided] = useState(false);
  const [count, setCount] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    repo.listCustomers().then((c) => { setCustomers(c); setCustomerId(c[0]?.id ?? ''); prefill(c[0]); setReady(true); });
    repo.listTemplates().then((tp) => { setTemplates(tp); setTemplateId(firstOf(tp, defaultFlow)); });
  }, [repo]);

  const sorted = [...templates].sort((a, b) => FLOW_ORDER.indexOf(flowOf(a).key) - FLOW_ORDER.indexOf(flowOf(b).key));
  const current = templates.find((x) => x.id === templateId);
  const flow = current ? flowOf(current) : null;
  const kind: WorkKind = kindOf(current);
  // バンニングのみの場合は、一般輸出向けがあればそれを初期値にする。
  function firstOf(list: WorkTypeTemplate[], key?: FlowKey, group?: FlowGroup) {
    const byFlow = [...list].sort((a, b) => FLOW_ORDER.indexOf(flowOf(a).key) - FLOW_ORDER.indexOf(flowOf(b).key));
    const mine = byFlow.filter((x) => (key ? flowOf(x).key === key : group ? flowOf(x).group === group : true));
    return (mine.find((x) => key === 'vanning' && x.route === '輸出') ?? mine[0] ?? byFlow[0])?.id ?? '';
  }

  // Selecting a customer pulls its registered contact into the assignee fields.
  function prefill(c?: Customer) {
    setAssigneeName(c?.contactName ?? '');
    setAssigneeContact(c?.phone ?? '');
    setAssigneeEmail(c?.email ?? '');
  }
  function pickCustomer(id: string) {
    setCustomerId(id);
    prefill(customers.find((x) => x.id === id));
  }

  // A load plan seeds one container slot per planned container (placeholders the user replaces).
  useEffect(() => {
    if (plan) setContainerNo(Array.from({ length: plan.containerCount }, (_, i) => `${plan.containerLabel} #${i + 1}`).join(', '));
  }, [plan]);

  useEffect(() => {
    if (!onPreviewChange) return;
    const tpl = templates.find((tp) => tp.id === templateId);
    const required = tpl ? tpl.requiredPhotos.filter((s) => s.required).length || tpl.minCount : 0;
    onPreviewChange({
      customerName: customers.find((c) => c.id === customerId)?.name ?? '',
      route: tpl?.route ?? null, carrier: tpl?.carrier ?? null,
      containerNos: numbers(),
      requiredCount: required, slotKeys: tpl?.requiredPhotos.filter((s) => s.required).map((s) => s.key) ?? [],
      bookingNo, vessel, cutDate, flow: tpl ? flowOf(tpl) : null, cargo: cargoText(cargo) ?? '',
    });
  }, [onPreviewChange, customers, templates, customerId, templateId, containerNo, undecided, count, bookingNo, vessel, cutDate, cargoName, cargoQty, cargoUnit]);

  const cargo = { cargoName: cargoName.trim() || null, cargoQty: /^\d+$/.test(cargoQty) ? Number(cargoQty) : null, cargoUnit: cargoUnit.trim() || null };
  function numbers(): string[] {
    if (kind === 'container' && undecided) return pendingNos(count);
    return containerNo.split(/[,、\n]/).map((s) => s.trim()).filter(Boolean).map((s) => (kind === 'container' && /^[a-z]{4}[\s-]?\d{6}[\s-]?\d$/i.test(s) ? s.replace(/[\s-]/g, '').toUpperCase() : s));
  }
  const containerNos = numbers();
  const badDigits = kind === 'container' ? containerNos.filter((n) => /^[A-Z]{4}\d{7}$/.test(n) && !iso6346Valid(n)) : [];
  const canSubmit = customers.length > 0 && containerNos.length > 0 && !!templateId && !busy;
  const selectedTpl = templates.find((tp) => tp.id === templateId);
  const requiredSlots = selectedTpl ? selectedTpl.requiredPhotos.filter((s) => s.required) : [];

  function reset() { setCreated(null); setTo('worker'); setContainerNo(''); prefill(customers.find((x) => x.id === customerId)); setWorkDate(''); setBookingNo(''); setVessel(''); setCutDate(''); setUndecided(false); setCount(1); setCargoName(''); setCargoQty(''); setCargoUnit(''); }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setBusy(true); setError(null);
    const ship = { bookingNo: bookingNo.trim() || null, vessel: flow?.carrier ? vessel.trim() || null : null, cutDate: cutDate || null };
    let workerToken: string; let orderId: string;
    try { ({ workerToken, order: { id: orderId } } = await repo.createWorkOrder({
      ...(ship.bookingNo || ship.vessel || ship.cutDate ? ship : {}), ...(cargo.cargoName || cargo.cargoQty != null ? cargo : {}),
      customerId, templateId, containerNos, workDate: workDate || null, assigneeName, assigneeContact, assigneeEmail: assigneeEmail || null,
      plannedContainerType: plan?.containerLabel ?? null, plannedContainerCount: plan?.containerCount ?? null,
    })); } catch { setError(t.create.failed); return; } finally { setBusy(false); }
    const link = `${location.origin}/c/${workerToken}`;
    const customer = customers.find((c) => c.id === customerId)?.name ?? '';
    const tpl = templates.find((tp) => tp.id === templateId);
    const quickLink = `${location.origin}/p/${workerToken}`;
    const req = { company: customer, person: assigneeName || null, kind, flow: flowOf(current), cargo: cargoText(cargo), nos: containerNos, requiredCount: requiredSlots.length || (tpl?.minCount ?? 0), ...ship, warning: tpl?.warningText ?? null };
    setCreated({
      containerNo: containerNos[0] + (containerNos.length > 1 ? ` ほか${containerNos.length - 1}件` : ''),
      customer,
      route: tpl?.route ?? null,
      requiredCount: tpl ? (tpl.requiredPhotos.filter((s) => s.required).length || tpl.minCount) : 0,
      link, email: assigneeEmail, orderId, info: req,
      request: buildRequest({ ...req, link }), quickLink, quickRequest: buildQuickRequest({ ...req, link: quickLink }),
    });
    onCreated?.();
    toast(t.create.issued, 'positive');
  }

  if (created) {
    return (
      <div>
        <strong style={{ fontSize: 17 }}>{t.create.successTitle}</strong>
        <div style={{ fontSize: 14, color: C.text, margin: '4px 0 18px' }}>{created.customer} / {created.containerNo}。{created.info.flow.key === 'delivery' ? '下の文面を直して、配送ドライバーへ送ってください。' : '送る相手を選び、文面を直して送ってください。'}</div>
        <div style={crd.miniLabel}>{t.create.requestHead}</div>
        {created.info.flow.key !== 'delivery' && <div style={{ marginBottom: 14 }}><SendTo value={to} onChange={setTo} /></div>}
        {created.info.flow.key === 'delivery' || to === 'driver' ? <DriverRequest repo={repo} orderId={created.orderId} info={created.info} />
          : to === 'checker' ? <CheckerRequest repo={repo} orderId={created.orderId} info={created.info} />
          : <RequestChoice quick={{ text: created.quickRequest, url: created.quickLink }} guided={{ text: created.request, url: created.link }} subject={`${t.create.requestSubject}${created.containerNo}`} email={created.email} testId="worker-link" />}
        <div style={{ display: 'flex', gap: 8, marginTop: 18, justifyContent: 'flex-end' }}>
          <Button variant="ghost" onClick={reset}>{t.create.oneMore}</Button>
          {onDone && <Button onClick={onDone}>{t.create.toBoard}</Button>}
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} style={{ maxWidth: 560 }}>
      <div role="group" aria-label="作業の種類" style={crd.kinds}>
        {(['export', 'import', 'storage', 'delivery'] as const).filter((g) => templates.some((x) => flowOf(x).group === g)).map((k) => (
          <button key={k} type="button" aria-pressed={flow?.group === k} onClick={() => setTemplateId(firstOf(templates, undefined, k))} style={{ ...crd.kind, ...(flow?.group === k ? crd.kindOn : {}) }}>{GROUP_LABEL[k]}</button>
        ))}
      </div>
      {plan && (
        <div style={crd.plan}>
          <div style={crd.planTop}>
            <strong style={{ color: C.tealStrong, fontSize: 13 }}>{t.create.plan}</strong>
            {onClearPlan && <button type="button" onClick={onClearPlan} style={crd.planClear}>✕ {t.create.planClear}</button>}
          </div>
          <div style={crd.planBody}><b>{plan.containerLabel}</b> × {plan.containerCount}{t.load.unit} · {plan.totalCbm.toFixed(1)} CBM · {t.load.fill} {plan.fills.join(' / ')}%</div>
          <div style={crd.planHint}>{t.create.planHint}</div>
        </div>
      )}
      {ready && customers.length === 0 ? (
        <div style={{ marginBottom: 12, padding: '12px 14px', background: C.surfaceAlt, borderRadius: 4 }}>
          <div style={{ fontSize: 13, color: C.text, marginBottom: 8 }}>{t.create.noCustomer}</div>
          {onManageCustomers && <Button variant="ghost" onClick={onManageCustomers}>{t.create.manageCustomers}</Button>}
        </div>
      ) : (
        <Field label={t.create.customer}>
          <Select value={customerId} onChange={pickCustomer} ariaLabel={t.create.customer}
            options={customers.map((c) => ({ value: c.id, label: c.name }))} />
        </Field>
      )}

      {flow && (
        <div role="group" aria-label={t.create.type} style={{ marginBottom: 16 }}>
          <div style={crd.miniLabel}>{t.create.type}</div>
          {FLOW_ORDER.filter((k) => FLOWS[k].group === flow.group && sorted.some((x) => flowOf(x).key === k)).map((k) => (
            <button key={k} type="button" aria-pressed={flow.key === k} onClick={() => setTemplateId(firstOf(templates, k))} style={{ ...crd.flow, ...(flow.key === k ? crd.flowOn : {}) }}>
              <b>{FLOWS[k].label}</b><span style={{ fontSize: 13, color: C.text }}>{FLOWS[k].stages.map((x) => x.label).join(' → ')}</span>
            </button>
          ))}
          {flow.key === 'vanning' && (
            <div style={{ marginTop: 10 }}><div style={crd.miniLabel}>{t.create.template}</div><div style={crd.chips}>
              {sorted.filter((x) => flowOf(x).key === 'vanning').map((tp) => (
                <button key={tp.id} type="button" aria-pressed={tp.id === templateId} onClick={() => setTemplateId(tp.id)} style={{ ...crd.chip, ...(tp.id === templateId ? crd.chipActive : {}) }}>{tp.name}</button>
              ))}
            </div></div>
          )}
        </div>
      )}

      {flow && (
        <div style={crd.two}>
          <Field label={flow.reference}><input style={inputStyle} value={bookingNo} onChange={(e) => setBookingNo(e.target.value)} /></Field>
          <Field label={flow.deadline}><input type="date" style={inputStyle} value={cutDate} onChange={(e) => setCutDate(e.target.value)} /></Field>
          {flow.carrier && <Field label={flow.carrier}><input style={inputStyle} value={vessel} onChange={(e) => setVessel(e.target.value)} /></Field>}
          <Field label={t.create.cargoName}><input style={inputStyle} value={cargoName} onChange={(e) => setCargoName(e.target.value)} /></Field>
          <Field label={t.create.cargoQty}><input inputMode="numeric" style={inputStyle} value={cargoQty} onChange={(e) => setCargoQty(e.target.value.replace(/[^\d]/g, '').slice(0, 7))} /></Field>
          <Field label={t.create.cargoUnit}><input style={inputStyle} value={cargoUnit} placeholder={t.create.cargoUnitPh} onChange={(e) => setCargoUnit(e.target.value)} /></Field>
        </div>
      )}
      {!(kind === 'container' && undecided) && (
        <Field label={kind === 'container' ? t.create.container : t.create.control}><input style={inputStyle} value={containerNo} onChange={(e) => setContainerNo(e.target.value)} placeholder={kind === 'container' ? t.create.containerPh : t.create.controlPh} /></Field>
      )}
      {badDigits.map((n) => <div key={n} role="alert" style={{ fontSize: 13, color: C.negative, margin: '-6px 0 12px' }}>{t.create.badDigit(n)}</div>)}
      {kind === 'container' && !plan && (
        <div style={{ margin: '-4px 0 16px', fontSize: 14 }}>
          <label style={{ display: 'inline-flex', gap: 8, alignItems: 'center', cursor: 'pointer' }}><input type="checkbox" checked={undecided} onChange={(e) => setUndecided(e.target.checked)} />{t.create.undecided}</label>
          {undecided && (
            <div style={{ marginTop: 10 }}>
              <label style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>{t.create.count}<input type="number" min={1} max={30} value={count} onChange={(e) => setCount(Math.min(30, Math.max(1, Number(e.target.value) || 1)))} style={{ ...inputStyle, width: 80 }} /></label>
              <div style={{ fontSize: 13, color: C.text, marginTop: 6 }}>{t.create.undecidedHint}</div>
            </div>
          )}
        </div>
      )}
      {ready && customers.length > 0 && containerNos.length === 0 && (
        <div style={{ fontSize: 13, color: C.text, marginTop: -6, marginBottom: 12 }}>{t.create.containerHint}</div>
      )}

      <div style={crd.two}>
      <Field label={t.create.workDate}><input type="date" style={inputStyle} value={workDate} onChange={(e) => setWorkDate(e.target.value)} /></Field>
      <Field label={t.create.assigneeName}><input style={inputStyle} value={assigneeName} onChange={(e) => setAssigneeName(e.target.value)} /></Field>
      <Field label={t.create.assigneeContact}><input style={inputStyle} value={assigneeContact} onChange={(e) => setAssigneeContact(e.target.value)} /></Field>
      <Field label={t.create.assigneeEmail}><input type="email" style={inputStyle} value={assigneeEmail} onChange={(e) => setAssigneeEmail(e.target.value)} /></Field>
      </div>
      {error && <div role="alert" style={{ color: C.negative, fontSize: 14, marginBottom: 10 }}>{error}</div>}
      <Button type="submit" disabled={ready && !canSubmit}>{t.create.submit}</Button>
    </form>
  );
}

const crd = {
  kinds: { display: 'flex', borderBottom: `2px solid ${C.navy}`, marginBottom: 18 } as const,
  kind: { fontFamily: FONT.sans, fontSize: 14, fontWeight: 700, padding: '9px 18px', marginRight: 6, border: `1px solid ${C.line}`, borderBottom: 0, borderRadius: '4px 4px 0 0', background: C.surfaceAlt, color: C.text, cursor: 'pointer' } as const,
  kindOn: { background: C.navy, color: C.white } as const,
  two: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0 16px' } as const,
  flow: { display: 'flex', flexDirection: 'column' as const, gap: 3, width: '100%', textAlign: 'left' as const, padding: '10px 12px', marginBottom: 6, border: `1px solid ${C.lineStrong}`, borderRadius: 4, background: C.white, color: C.textStrong, fontFamily: FONT.sans, fontSize: 14, cursor: 'pointer' } as const,
  flowOn: { background: C.tealTint, border: `1px solid ${C.teal}` } as const,
  chips: { display: 'flex', flexWrap: 'wrap' as const, gap: 6 } as const,
  chip: { fontFamily: FONT.sans, fontSize: 13, padding: '8px 12px', borderRadius: 4, border: `1px solid ${C.lineStrong}`, background: C.white, color: C.textStrong, cursor: 'pointer', textAlign: 'left' as const } as const,
  chipActive: { background: C.tealTint, border: `1px solid ${C.teal}`, fontWeight: 700 } as const,
  plan: { background: C.tealTint, border: `1px solid ${C.teal}`, borderRadius: 4, padding: '10px 12px', marginBottom: 14 } as const,
  planTop: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 } as const,
  planClear: { border: 0, background: 'transparent', color: C.muted, cursor: 'pointer', fontSize: 12, fontFamily: FONT.sans } as const,
  planBody: { fontFamily: FONT.sans, fontSize: 13, color: C.navy } as const,
  planHint: { fontFamily: FONT.sans, fontSize: 12, color: C.text, marginTop: 4 } as const,
  miniLabel: { fontSize: 13, fontWeight: 700, color: C.text, marginBottom: 8 } as const,
};
