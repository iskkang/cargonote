import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import { createInMemoryAdminRepo } from '../../src/admin/repo';
import { boardStatus } from '../../src/admin/WorkOrderBoard';
import { ReviewPanel } from '../../src/admin/ReviewPanel';
import { createInMemoryWorkerClient } from '../../src/worker/workerClient';
import { QuickCapture } from '../../src/worker/QuickCapture';
import { shotTime } from '../../src/worker/useShooter';
import { uploadSlotPhoto } from '../../src/worker/uploadPhoto';
import { buildViewerManifest } from '../../src/domain/viewer';
import { buildQuickRequest, buildReport } from '../../src/domain/requestText';
import { FLOWS } from '../../src/domain/flows';

const send = vi.hoisted(() => ({ fail: false }));
vi.mock('../../src/worker/sendPhoto', () => ({
  drainShots: async () => {},
  sendPhoto: async (client: any, s: any) => {
    if (send.fail) throw new Error('offline');
    await client.insertPhoto(s.token, { containerId: s.containerId, slotKey: s.slotKey, displayPath: 'd', thumbPath: 't', fileHash: 'h', byteSize: 1, capturedAt: s.capturedAt });
  },
}));
vi.mock('../../src/worker/offlineQueue', () => ({ enqueueShot: async () => {}, pendingShots: async () => [{ id: 'left' }], draftShots: async () => [], dropShot: async () => {} }));

async function job() {
  const repo = createInMemoryAdminRepo();
  const r = await repo.createWorkOrder({ customerId: 'cust-mtl', templateId: 'tpl-export_air', containerNos: ['IN-1'], workDate: null, assigneeName: '', assigneeContact: '' });
  const sum = async () => (await repo.listWorkOrderSummaries()).find((x) => x.order.id === r.order.id)!;
  return { repo, ...r, sum };
}
const open = (repo: ReturnType<typeof createInMemoryAdminRepo>, token: string) => render(
  <MemoryRouter initialEntries={[`/p/${token}`]}><Routes><Route path="/p/:token" element={<QuickCapture client={createInMemoryWorkerClient(repo)} />} /></Routes></MemoryRouter>);
const file = (n: string, t: string) => new File(['x'], n, { type: 'image/jpeg', lastModified: Date.parse(t) });
beforeEach(() => { send.fail = false; URL.createObjectURL = () => 'blob:x'; });

const yes = () => { fireEvent.click(screen.getByRole('button', { name: /^送信する/ })); fireEvent.click(screen.getByRole('button', { name: 'はい、送信する' })); };

test('nothing is uploaded until send is confirmed; then success, OK, and the page closes', async () => {
  const { repo, workerToken, sum } = await job();
  const close = vi.spyOn(window, 'close').mockImplementation(() => {});
  open(repo, workerToken);
  const camera = await screen.findByLabelText('写真を撮る');
  expect(screen.getByRole('button', { name: '写真を撮ると送信できます' })).toBeDisabled();
  fireEvent.change(camera, { target: { files: [file('a.jpg', '2026-12-20T01:00:00Z')] } });
  fireEvent.change(screen.getByLabelText('アルバムから選ぶ'), { target: { files: [file('b.jpg', '2026-12-21T01:00:00Z'), file('c.jpg', '2026-12-21T02:00:00Z'), file('d.jpg', '2026-12-21T03:00:00Z')] } });
  expect(await screen.findAllByText('未送信')).toHaveLength(4);
  fireEvent.click(screen.getAllByRole('button', { name: 'この写真を消す' })[0]);
  fireEvent.click(screen.getByRole('button', { name: '送信する(3枚)' }));
  expect(screen.getByRole('dialog', { name: '3枚の写真を送信しますか?' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'いいえ' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect((await sum()).freeCount).toBe(0);
  yes();
  expect(await screen.findByRole('dialog', { name: '問題なく送信できました' })).toBeInTheDocument();
  const s = await sum();
  expect(s.freeCount).toBe(3); expect(boardStatus(s).label).toBe('review');
  expect(close).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: '確認' }));
  expect(close).toHaveBeenCalledOnce();
  expect(screen.getByRole('dialog', { name: '送信が完了しました' })).toBeInTheDocument();
  close.mockRestore();
});

test('photos that could not be sent are never reported as success, and can be sent again', async () => {
  const { repo, workerToken, sum } = await job();
  send.fail = true;
  open(repo, workerToken);
  fireEvent.change(await screen.findByLabelText('写真を撮る'), { target: { files: [file('a.jpg', '2026-12-20T01:00:00Z')] } });
  yes();
  expect(await screen.findByRole('dialog', { name: '1枚を送信できませんでした' })).toBeInTheDocument();
  expect(screen.getByText('電波待ち')).toBeInTheDocument();
  send.fail = false;
  fireEvent.click(screen.getByRole('button', { name: 'もう一度送信する' }));
  expect(await screen.findByRole('dialog', { name: '問題なく送信できました' })).toBeInTheDocument();
  expect((await sum()).freeCount).toBe(1);
});

test('the link stops working once the report is issued, and works again after it is withdrawn', async () => {
  const { repo, order, workerToken } = await job();
  const m = buildViewerManifest((await repo.getWorkOrderReview(order.id))!, {});
  await repo.publish(order.id, m);
  open(repo, workerToken);
  expect(await screen.findByText(/このリンクは使えません/)).toBeInTheDocument();
  await repo.revokePublication(order.id);
  expect(await repo.getByWorkerToken(workerToken)).not.toBeNull();
});

test('office can assign, exclude and restore photos; the report groups the rest by day', async () => {
  const { repo, order, workerToken } = await job();
  const client = createInMemoryWorkerClient(repo);
  const ctn = (await client.bootstrap(workerToken))!.containers[0].id;
  for (const [i, t] of ['2026-12-20T03:00:00Z', '2026-12-21T03:00:00Z', '2026-12-21T04:00:00Z'].entries())
    await client.insertPhoto(workerToken, { containerId: ctn, slotKey: 'free', displayPath: `d${i}`, thumbPath: `t${i}`, fileHash: `h${i}`, byteSize: 1, capturedAt: t });
  render(<ReviewPanel workOrderId={order.id} repo={repo} onBack={() => {}} thumbUrls={async () => ({})} signViewer={async () => ({})} />);
  const picks = await screen.findAllByLabelText('写真の振り分け');
  expect(picks).toHaveLength(3);
  fireEvent.change(picks[0], { target: { value: 'wh_label' } });
  await waitFor(() => expect(screen.getAllByLabelText('写真の振り分け')).toHaveLength(2));
  expect(screen.getByRole('button', { name: '作業写真に戻す' })).toBeInTheDocument();
  fireEvent.change(screen.getAllByLabelText('写真の振り分け')[1], { target: { value: 'unused' } });
  expect(await screen.findByText('レポートに載せない写真 1枚')).toBeInTheDocument();
  const m = buildViewerManifest((await repo.getWorkOrderReview(order.id))!, {});
  expect(m.containers[0].photos.map((p) => [p.stage, p.label])).toEqual([['入荷検品', 'ラベル・ケースマーク'], ['作業写真 12/21', '作業写真']]);
  const text = buildReport(m, 'L');
  expect(text).toContain('撮影日:12/21'); expect(text).toContain('写真:2枚');
});

test('request text asks only to open and shoot', () => {
  const t = buildQuickRequest({ company: 'A社', person: null, kind: 'warehouse', flow: FLOWS.export_air, cargo: null, nos: ['IN-1'], requiredCount: 6, bookingNo: null, vessel: null, cutDate: '2027-01-08', warning: null, link: 'https://x.test/p/T' });
  expect(t).toContain('「送信する」を押すだけです'); expect(t).toContain('搬入期限が1/8(金)'); expect(t).not.toContain('6枚');
});

test('album photos keep their own time; a missing or future time falls back to now', () => {
  const now = Date.parse('2026-12-24T00:00:00Z');
  expect(shotTime({ lastModified: Date.parse('2026-12-20T00:00:00Z') }, now)).toBe('2026-12-20T00:00:00.000Z');
  expect(shotTime({}, now)).toBe('2026-12-24T00:00:00.000Z');
  expect(shotTime({ lastModified: now + 1e6 }, now)).toBe('2026-12-24T00:00:00.000Z');
});

test('a retry after the file was stored but the record was not still records it', async () => {
  const saved: unknown[] = [];
  await uploadSlotPhoto(new Blob(['x']), { slotKey: 'free', containerId: 'c' }, {
    makeVariants: async () => ({ display: new Blob(['d']), thumb: new Blob(['t']) }), sha256Hex: async () => 'h',
    storage: { upload: async () => ({ error: { message: 'The resource already exists' } }) }, insertPhoto: async (p) => { saved.push(p); }, now: () => 'T',
  });
  expect(saved).toHaveLength(1);
});

test('the worker count leaves out the photos the driver sent', async () => {
  const { repo, workerToken, order } = await job();
  const id = (await repo.getWorkOrderReview(order.id))!.containers[0].container.id;
  for (const slotKey of ['free', 'pod_cargo', 'pod_doc']) await repo.insertPhoto({ containerId: id, slotKey, displayPath: 'd', thumbPath: 't', fileHash: slotKey, byteSize: 1, capturedAt: '2026-12-24T00:00:00Z' });
  open(repo, workerToken);
  expect(await screen.findByText('1枚 届いています')).toBeInTheDocument();
});
