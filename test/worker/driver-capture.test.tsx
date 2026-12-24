import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import { createInMemoryAdminRepo } from '../../src/admin/repo';
import { DeliveryList } from '../../src/admin/DeliveryList';
import { ReviewPanel } from '../../src/admin/ReviewPanel';
import { createInMemoryDriverClient } from '../../src/worker/driverClient';
import { DRIVER_LANGS, DRIVER_TEXT, initialLang } from '../../src/worker/driverText';
import { langOfPlace } from '../../src/domain/placeLang';
import { DriverCapture } from '../../src/worker/DriverCapture';
import { buildViewerManifest } from '../../src/domain/viewer';
import { buildDriverRequest, buildReport } from '../../src/domain/requestText';
import { FLOWS } from '../../src/domain/flows';

const send = vi.hoisted(() => ({ n: 0 }));
vi.mock('../../src/worker/sendPhoto', () => ({
  drainShots: async () => {},
  sendPhoto: async (client: any, s: any) => client.insertPhoto(s.token, { containerId: s.containerId, slotKey: s.slotKey, displayPath: 'd', thumbPath: 't', fileHash: `h${++send.n}`, byteSize: 1, capturedAt: s.capturedAt }),
}));
vi.mock('../../src/worker/offlineQueue', () => ({ enqueueShot: async () => {}, pendingShots: async () => [] }));
beforeEach(() => { localStorage.clear(); URL.createObjectURL = () => 'blob:x'; });

async function job(tpl = 'tpl-import_lcl', nos = ['IN-1']) {
  const repo = createInMemoryAdminRepo();
  const { order } = await repo.createWorkOrder({ customerId: 'cust-mtl', templateId: tpl, containerNos: nos, workDate: null, assigneeName: '', assigneeContact: '' });
  const token = await repo.ensureDriverToken(order.id);
  const sum = async () => (await repo.listWorkOrderSummaries()).find((x) => x.order.id === order.id)!;
  return { repo, order, token, sum };
}
const open = (repo: ReturnType<typeof createInMemoryAdminRepo>, token: string, q = '?lang=ja') => {
  const client = createInMemoryDriverClient(repo);
  return render(<MemoryRouter initialEntries={[`/d/${token}${q}`]}><Routes><Route path="/d/:token" element={<DriverCapture client={client} />} /></Routes></MemoryRouter>);
};
const shoot = (el: HTMLElement) => fireEvent.change(el, { target: { files: [new File(['x'], 'a.jpg', { type: 'image/jpeg', lastModified: Date.parse('2026-12-24T06:00:00Z') })] } });
const panel = (repo: ReturnType<typeof createInMemoryAdminRepo>, id: string) => render(<ReviewPanel workOrderId={id} repo={repo} onBack={() => {}} thumbUrls={async () => ({})} signViewer={async () => ({})} />);

test('two photos complete a delivery; nothing to type and no send button', async () => {
  const { repo, token, sum } = await job();
  open(repo, token);
  const cams = await screen.findAllByLabelText('撮影する');
  expect(cams).toHaveLength(2);
  expect(screen.queryByRole('textbox')).toBeNull(); expect(screen.queryByRole('button')).toBeNull();
  shoot(cams[0]);
  await waitFor(async () => expect((await sum()).pod).toMatchObject({ cargo: 1, doc: 0, complete: false }));
  shoot(await screen.findByLabelText('撮影する'));
  expect(await screen.findByText('配達の記録が届きました')).toBeInTheDocument();
  expect((await sum()).pod).toMatchObject({ cargo: 1, doc: 1, complete: true });
});

test('several cargoes are tracked one by one', async () => {
  const { repo, token, sum } = await job('tpl-delivery', ['A', 'B']);
  open(repo, token);
  shoot((await screen.findAllByLabelText('撮影する'))[0]);
  await screen.findByText('1枚 届いています');
  shoot(screen.getByLabelText('撮影する'));
  expect(await screen.findByText(/残り1件/)).toBeInTheDocument();
  expect((await sum()).pod.complete).toBe(false);
});

test('driver link still works after the report is issued, and the office can refresh the report on the same link', async () => {
  const { repo, order, token } = await job();
  const { viewerToken } = await repo.publish(order.id, buildViewerManifest((await repo.getWorkOrderReview(order.id))!, {}));
  const v = open(repo, token);
  shoot((await screen.findAllByLabelText('撮影する'))[1]);
  await screen.findByText('1枚 届いています');
  v.unmount();
  panel(repo, order.id);
  fireEvent.click(await screen.findByRole('button', { name: 'レポートを更新する' }));
  await waitFor(async () => expect((await repo.getViewerManifest(viewerToken))!.containers[0].photos.map((p) => [p.stage, p.label])).toEqual([['配達・受領', 'サイン済みの受領書']]));
  await waitFor(() => expect(screen.queryByRole('button', { name: 'レポートを更新する' })).toBeNull());
  expect(await repo.getViewerToken(order.id)).toBe(viewerToken);
});

test('office sends the driver link from the job, always the same one', async () => {
  const { repo, order, token } = await job();
  panel(repo, order.id);
  fireEvent.click(await screen.findByRole('button', { name: /^ドライバーへ送る/ }));
  expect((await screen.findByTestId('driver-link')).textContent).toContain(`/d/${token}`);
});

test('delivery list shows what is still missing first', async () => {
  const { repo, order } = await job();
  const b = await repo.createWorkOrder({ customerId: 'cust-mtl', templateId: 'tpl-delivery', containerNos: ['D-2'], workDate: null, assigneeName: '', assigneeContact: '' });
  const c = (await repo.getWorkOrderReview(order.id))!.containers[0].container.id;
  for (const slotKey of ['pod_cargo', 'pod_doc']) await repo.insertPhoto({ containerId: c, slotKey, displayPath: '', thumbPath: '', fileHash: slotKey, byteSize: 1, capturedAt: '2026-12-24T06:00:00Z' });
  render(<DeliveryList repo={repo} onSelect={() => {}} />);
  const rows = await screen.findAllByTestId('delivery-row');
  expect(rows.map((r) => r.textContent)).toEqual([expect.stringContaining('D-2'), expect.stringContaining('IN-1')]);
  expect(rows[0].textContent).toContain('受領書待ち'); expect(rows[1].textContent).toContain('受領済み');
  expect(b.order.id).not.toBe(order.id);
});

test('texts: the driver is told two things and never the customer; the report names the signed receipt', async () => {
  const t = buildDriverRequest({ flow: FLOWS.import_lcl, cargo: '雑貨 / 24 CT', nos: ['IN-1'], bookingNo: null, cutDate: null, link: 'L', ...({ company: '秘密の荷主' } as object) });
  expect(t).toContain('2. 受取サインの入った受領書'); expect(t).not.toContain('秘密の荷主');
  const { repo, order } = await job('tpl-delivery');
  const c = (await repo.getWorkOrderReview(order.id))!.containers[0].container.id;
  await repo.insertPhoto({ containerId: c, slotKey: 'pod_doc', displayPath: '', thumbPath: '', fileHash: 'x', byteSize: 1, capturedAt: '2026-12-24T03:00:00Z' });
  const r = buildReport(buildViewerManifest((await repo.getWorkOrderReview(order.id))!, {}), 'L');
  expect(r).toContain('【配達の記録】'); expect(r).toContain('受領書:12/24 サイン済みの写真あり');
});

test('the driver page opens in the language of the link, can be switched, and remembers the choice', async () => {
  const { repo, token } = await job();
  const v = open(repo, token, '?lang=ru');
  expect(await screen.findAllByLabelText('Сделать фото')).toHaveLength(2);
  fireEvent.change(screen.getByLabelText('Язык'), { target: { value: 'vi' } });
  expect(screen.getAllByLabelText('Chụp ảnh')).toHaveLength(2);
  v.unmount();
  open(repo, token, '?lang=ru');
  expect(await screen.findAllByLabelText('Chụp ảnh')).toHaveLength(2);
});

test('language falls back from link to device to Japanese', () => {
  expect(initialLang('?lang=ko', ['en-US'])).toBe('ko');
  expect(initialLang('?lang=xx', ['de-DE', 'zh-CN'])).toBe('zh');
  expect(initialLang('', ['de-DE'])).toBe('ja');
});

test('office picks the language: message and link change together', async () => {
  const { repo, order, token } = await job();
  panel(repo, order.id);
  fireEvent.click(await screen.findByRole('button', { name: /^ドライバーへ送る/ }));
  await screen.findByTestId('driver-link');
  fireEvent.click(screen.getByLabelText('ドライバーの言語'));
  fireEvent.click(screen.getByText('中文'));
  expect(screen.getByTestId('driver-link').textContent).toContain(`/d/${token}?lang=zh`);
  expect(document.querySelector('textarea')!.value).toContain('收货人签字的签收单');
});

test('no Japanese is left in the other languages', () => {
  for (const { code } of DRIVER_LANGS.filter((l) => l.code !== 'ja')) {
    const all = JSON.stringify(DRIVER_TEXT[code], (_, v) => (typeof v === 'function' ? v(2) : v));
    expect(all).not.toMatch(/[\u3040-\u30ff]/);
  }
});

test('the destination address decides the language', () => {
  const cases: [string, string | null][] = [
    ['Almaty, Kazakhstan', 'kk'], ['г. Алматы, ул. Абая 10', 'kk'], ['カザフスタン アルマトイ市', 'kk'], ['알마티 카자흐스탄', 'kk'],
    ['Bishkek, Moskovskaya st. 1', 'ky'], ['г. Бишкек', 'ky'], ['Osh, Kyrgyzstan', 'ky'], ['Kyrgyz Republic', 'ky'],
    ['Moscow, Russia', 'ru'], ['Владивосток, ул. Светланская 1', 'ru'], ['Tashkent, Uzbekistan', 'ru'], ['ул. Ленина 5', 'ru'],
    ['東京都港区赤坂1-1', 'ja'], ['Osaka, Japan', 'ja'], ['Busan, Korea', 'ko'], ['Qingdao, China', 'zh'], ['Hanoi', 'vi'],
    ['Hamburg, Germany', 'en'], ['Washington, Kosher Food Inc', 'en'], ['', null], ['中央区一丁目', null],
  ];
  for (const [p, l] of cases) expect([p, langOfPlace(p)]).toEqual([p, l]);
});

test('typing the address switches message and link, is saved, and reaches the driver', async () => {
  const { repo, order, token } = await job();
  const v = panel(repo, order.id);
  fireEvent.click(await screen.findByRole('button', { name: /^ドライバーへ送る/ }));
  const box = await screen.findByLabelText('到着地の住所(任意)');
  fireEvent.change(box, { target: { value: 'Almaty, Kazakhstan' } });
  expect(screen.getByTestId('driver-link').textContent).toContain('?lang=kk');
  expect(document.querySelector('textarea')!.value).toContain('Жеткізу мекенжайы: Almaty, Kazakhstan');
  fireEvent.blur(box);
  await waitFor(async () => expect((await repo.getWorkOrderReview(order.id))!.order.deliveryPlace).toBe('Almaty, Kazakhstan'));
  v.unmount();
  open(repo, token, '?lang=kk');
  expect(await screen.findByText('Almaty, Kazakhstan')).toBeInTheDocument();
});
