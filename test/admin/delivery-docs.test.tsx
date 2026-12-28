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
  const ok = async () => { for (const p of await repo.listPhotos(cid)) if (p.confirmed === false) await repo.confirmDocument(p.id); };
  return { repo, order, token, add, ok };
}
const list = (repo: ReturnType<typeof createInMemoryAdminRepo>) => render(<DeliveryList repo={repo} onSelect={() => {}} />);

test('a missing document is late only after its due date, and stops being late once it arrives', async () => {
  const { repo, order, add, ok } = await job();
  await repo.setDocs(order.id, { needCmr: true, docsDue: ymd(-3) });
  await add('pod_cargo'); await add('pod_doc'); await ok();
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
  await repo.setDocs(order.id, { docsDue: ymd(-3) }); await add('pod_cmr'); await ok();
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

test('a photo alone does not finish the delivery: someone checks it, or asks for a new one', async () => {
  const { repo, order, token, add } = await job();
  await repo.setDocs(order.id, { needCmr: true });
  await add('pod_cargo'); await add('pod_doc'); await add('pod_cmr');
  const a = render(<WorkOrderBoard repo={repo} openOnly onLate={() => {}} />);
  expect(await screen.findByRole('alert')).toHaveTextContent('届いた書類の確認が必要な貨物が 1件'); a.unmount();
  const l = list(repo); expect(await screen.findByText('受領書・CMRの確認が必要')).toBeInTheDocument(); l.unmount();
  const p = render(<ReviewPanel workOrderId={order.id} repo={repo} onBack={() => {}} thumbUrls={async () => ({})} signViewer={async () => ({})} />);
  expect(await screen.findByTestId('docs-check')).toHaveTextContent('受領書(POD)、CMRの中身を確認してください');
  fireEvent.click(screen.getAllByRole('button', { name: '確認しました' })[0]);
  await waitFor(() => expect(screen.getByTestId('docs-check')).toHaveTextContent(/^CMRの中身/));
  expect(screen.getByText('確認済み')).toBeInTheDocument();
  fireEvent.click(screen.getAllByRole('button', { name: '撮り直しを頼む' })[1]);
  await waitFor(() => expect(document.querySelector('textarea')!.value).toMatch(/撮り直してお送りください。[\s\S]*撮り直す書類: サイン済みの CMR\n/));
  p.unmount();
  const job2 = await createInMemoryDriverClient(repo).bootstrap(token);
  expect(job2!.containers[0]).toMatchObject({ doc: 1, cmr: 0 });
});

test('where the check table is not there yet, arrival still finishes the delivery', () => {
  const p = (slotKey: string) => ({ containerId: 'a', slotKey, status: 'uploaded', capturedAt: null }) as never;
  expect(podSummary([{ id: 'a' }], [p('pod_cargo'), p('pod_doc')])).toMatchObject({ unchecked: [], complete: true });
});
