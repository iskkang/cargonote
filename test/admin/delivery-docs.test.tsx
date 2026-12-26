import { vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { createInMemoryAdminRepo } from '../../src/admin/repo';
import { DeliveryList } from '../../src/admin/DeliveryList';
import { ReviewPanel } from '../../src/admin/ReviewPanel';
import { WorkOrderBoard } from '../../src/admin/WorkOrderBoard';
import { daysLate, podSummary } from '../../src/domain/pod';
import { buildDriverRequest } from '../../src/domain/requestText';
import { FLOWS } from '../../src/domain/flows';
import { DriverCapture } from '../../src/worker/DriverCapture';
import { createInMemoryDriverClient } from '../../src/worker/driverClient';
import { DRIVER_LANGS, DRIVER_TEXT } from '../../src/worker/driverText';

const ymd = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
async function job() {
  const repo = createInMemoryAdminRepo();
  const { order } = await repo.createWorkOrder({ customerId: 'cust-mtl', templateId: 'tpl-delivery', containerNos: ['IN-1'], workDate: null, assigneeName: '', assigneeContact: '' });
  const token = await repo.ensureDriverToken(order.id);
  const cid = (await repo.getWorkOrderReview(order.id))!.containers[0].container.id;
  const add = (slotKey: string) => repo.insertPhoto({ containerId: cid, slotKey, displayPath: 'd', thumbPath: 't', fileHash: slotKey, byteSize: 1, capturedAt: '2026-12-24T06:00:00Z' });
  return { repo, order, token, add };
}
const list = (repo: ReturnType<typeof createInMemoryAdminRepo>) => render(<DeliveryList repo={repo} onSelect={() => {}} />);

test('a missing document is late only after its due date, and stops being late once it arrives', async () => {
  const { repo, order, add } = await job();
  await repo.setDocs(order.id, { needCmr: true, docsDue: ymd(-3) });
  await add('pod_cargo'); await add('pod_doc');
  const a = list(repo);
  const row = await screen.findByTestId('delivery-row');
  expect(row).toHaveTextContent('3日超過'); expect(screen.getByText(/期限を過ぎた書類 1件/)).toBeInTheDocument();
  a.unmount();
  const go = vi.fn();
  const b = render(<WorkOrderBoard repo={repo} openOnly onLate={go} />);
  expect(await screen.findByRole('alert')).toHaveTextContent('期限を過ぎた貨物が 1件');
  expect(screen.getByText('受領書 1枚、CMR待ち')).toBeInTheDocument(); expect(screen.getAllByText('作業中').length).toBeGreaterThan(0);
  fireEvent.click(screen.getByRole('button', { name: '確認する' })); expect(go).toHaveBeenCalled(); b.unmount();
  await repo.setDocs(order.id, { docsDue: ymd(0) });
  const c = list(repo); expect(await screen.findByText('CMR待ち')).toBeInTheDocument(); c.unmount();
  await repo.setDocs(order.id, { docsDue: ymd(-3) }); await add('pod_cmr');
  list(repo); expect(await screen.findByText('受領済み')).toBeInTheDocument();
  expect(screen.queryByText(/超過/)).toBeNull();
});

test('two cargoes: one CMR does not hide the other one missing', () => {
  const p = (containerId: string, slotKey: string) => ({ containerId, slotKey, status: 'uploaded', capturedAt: null }) as never;
  const s = podSummary([{ id: 'a' }, { id: 'b' }], [p('a', 'pod_doc'), p('b', 'pod_doc'), p('a', 'pod_cmr')], true);
  expect(s.missing).toEqual(['cmr']);
  expect(daysLate({ docsDue: null }, s)).toBe(0);
});

test('the office asks for the CMR, the driver gets a third step, and the reminder names what is missing', async () => {
  const { repo, order, token, add } = await job();
  await add('pod_doc');
  const p = render(<ReviewPanel workOrderId={order.id} repo={repo} onBack={() => {}} thumbUrls={async () => ({})} signViewer={async () => ({})} />);
  fireEvent.click(await screen.findByRole('button', { name: /^ドライバーへ送る/ }));
  fireEvent.click(await screen.findByLabelText(/CMR.*も回収する/));
  fireEvent.change(screen.getByLabelText('書類の期限'), { target: { value: ymd(-1) } });
  expect(await screen.findByTestId('docs-due')).toHaveTextContent('CMRが未着。期限を1日過ぎています');
  fireEvent.click(await screen.findByRole('button', { name: '書類の催促' }));
  await waitFor(() => expect((screen.getAllByRole('textbox').find((x) => x.tagName === 'TEXTAREA') as HTMLTextAreaElement).value).toMatch(/未着の書類: サイン済みの CMR\n/));
  expect(screen.getByText('33')).toBeInTheDocument();
  p.unmount();
  render(<MemoryRouter initialEntries={[`/d/${token}?lang=ja`]}><Routes><Route path="/d/:token" element={<DriverCapture client={createInMemoryDriverClient(repo)} />} /></Routes></MemoryRouter>);
  expect(await screen.findByRole('heading', { name: 'サイン済みの CMR' })).toBeInTheDocument();
});

test('every language has its own request and reminder wording', () => {
  const base = { flow: FLOWS.delivery, cargo: null, nos: ['IN-1'], bookingNo: null, cutDate: null, link: 'L' };
  const all = DRIVER_LANGS.map((l) => buildDriverRequest({ ...base, needCmr: true, late: ['doc', 'cmr'] }, l.code));
  expect(new Set(all).size).toBe(DRIVER_LANGS.length);
  for (const { code } of DRIVER_LANGS) {
    const t = buildDriverRequest({ ...base, needCmr: true }, code);
    expect(t).toContain(`3. ${DRIVER_TEXT[code].msg.three}`); expect(t).toContain(DRIVER_TEXT[code].msg.how3);
    expect(buildDriverRequest(base, code)).not.toContain('CMR');
  }
});
