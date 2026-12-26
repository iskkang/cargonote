import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import { createInMemoryAdminRepo } from '../../src/admin/repo';
import { ReviewPanel } from '../../src/admin/ReviewPanel';
import { FLOWS, STAGE_SHOTS, checkResults } from '../../src/domain/flows';
import { slotLabel } from '../../src/domain/slotText';
import { VIEW_LANGS, tr, viewLangOf } from '../../src/viewer/terms';
import { ViewerGallery } from '../../src/viewer/ViewerGallery';
import { createInMemoryViewerClient } from '../../src/viewer/viewerClient';
import { ShareLinkBar } from '../../src/ui/ShareLinkBar';
import { telegramHref, whatsappHref } from '../../src/ui/share';

const JP = /[\u3040-\u30fa]/;
test('every label, stage and result a customer can see is translated', () => {
  const words = Object.values(FLOWS).flatMap((f) => [f.label, f.reference, f.carrier ?? '', ...f.stages.flatMap((s) => [s.label, ...s.checks.map((c) => c.label), ...STAGE_SHOTS[s.key].map((k) => slotLabel(k)), ...s.checks.flatMap((c) => c.kinds ?? [])])]);
  const extra = ['作業写真レポート', '損傷・追加の写真', '作業写真 12/24', slotLabel('damage'), slotLabel('pod_ng'), '問題なし', '異常あり:つぶれ、2個', '238(予定 240、2 不足)'];
  for (const { code } of VIEW_LANGS.filter((l) => l.code !== 'ja')) for (const w of [...words, ...extra].filter(Boolean)) {
    const out = tr(code, w);
    expect(`${code} ${w}: ${JP.test(out) || (/[一-龠]/.test(w) && out === w && !(code === 'zh' && w === '重量')) ? 'NG' : 'ok'}`).toBe(`${code} ${w}: ok`);
  }
  const rows = checkResults(FLOWS.import_fcl, { 'arrival.outer': { v: 'ng', kind: 'つぶれ', qty: '1', note: '右下' }, 'arrival.qty': { v: '238' } }, 240);
  expect(rows.map((r) => tr('en', r.value))).toEqual(['238 (planned 240, short 2)', 'Problem: crushed, 1 pcs, 右下']);
  expect(viewLangOf('kk')).toBe('ru'); expect(viewLangOf('vi')).toBe('en'); expect(viewLangOf(null)).toBe('ja');
});

test('mid-work photos go to the consignee in their language, and the worker link stays open', async () => {
  const repo = createInMemoryAdminRepo();
  const { order, workerToken } = await repo.createWorkOrder({ customerId: 'cust-mtl', templateId: 'tpl-export_air', containerNos: ['IN-9'], workDate: null, assigneeName: '', assigneeContact: '' });
  await repo.setDeliveryPlace(order.id, 'Bishkek');
  const c = (await repo.getByWorkerToken(workerToken))!.containers[0].id;
  const add = (h: string) => repo.insertPhoto({ containerId: c, slotKey: 'free', displayPath: h, thumbPath: h, fileHash: h, byteSize: 1, capturedAt: '2026-12-24T03:00:00Z' });
  await add('a');
  const sign = async (ps: string[]) => Object.fromEntries(ps.map((p) => [p, p]));
  render(<ReviewPanel workOrderId={order.id} repo={repo} onBack={() => {}} thumbUrls={sign} signViewer={sign} />);
  fireEvent.click(await screen.findByRole('button', { name: /^荷受人・お客様へ/ }));
  fireEvent.click(await screen.findByRole('button', { name: '写真を見るリンクをつくる' }));
  const link = (await screen.findByTestId('viewer-link')).textContent!;
  expect(link).toContain('?lang=ru');
  expect(document.querySelector('textarea')!.value).toContain('Направляем фотографии');
  expect(await repo.getByWorkerToken(workerToken)).not.toBeNull();
  const token = (await repo.getViewerToken(order.id))!;
  await add('b');
  fireEvent.click(screen.getByRole('button', { name: '最新の写真に更新する' }));
  await waitFor(async () => expect((await repo.getWorkOrderReview(order.id))!.order.status).toBe('sent'));
  const ask = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
  fireEvent.click(screen.getByRole('button', { name: '見られないようにする' }));
  await waitFor(() => expect(ask).toHaveBeenCalledTimes(1));
  fireEvent.click(screen.getByRole('button', { name: '見られないようにする' }));
  await waitFor(async () => expect(await repo.getViewerManifest(token)).toBeNull());
  expect(await repo.getByWorkerToken(workerToken)).not.toBeNull();
});

test('the customer page opens in the language of the link and can be switched', async () => {
  const repo = createInMemoryAdminRepo();
  const { viewerToken } = await repo.publish('wo-2', { route: null, customer: 'A', date: null, flowLabel: '輸出・航空', containers: [{ containerNo: 'IN-1', photos: [{ slotKey: 'wh_label', label: 'ラベル・ケースマーク', thumbUrl: 't', displayUrl: 'd', stage: '入荷検品' }] }] });
  const client = createInMemoryViewerClient(repo);
  render(<MemoryRouter initialEntries={[`/v/${viewerToken}?lang=en`]}><Routes><Route path="/v/:token" element={<ViewerGallery client={client} />} /></Routes></MemoryRouter>);
  expect(await screen.findByText('Cargo photo report')).toBeInTheDocument();
  expect(screen.getByText('Receiving inspection')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Language'), { target: { value: 'ru' } });
  expect(screen.getByText('Приёмка на складе')).toBeInTheDocument();
});

test('share buttons: order follows the language, and WeChat copies the message', async () => {
  const names = () => [...document.querySelectorAll('[data-testid="share-bar"] a, [data-testid="share-bar"] button')].slice(0, 4).map((e) => e.getAttribute('data-testid'));
  const v = render(<ShareLinkBar url="https://x.test/v/T" text={'hello\nhttps://x.test/v/T'} lang="ru" />);
  expect(names()).toEqual(['share-whatsapp', 'share-telegram', 'share-wechat', 'share-line']);
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.assign(navigator, { clipboard: { writeText } });
  fireEvent.click(screen.getByTestId('share-wechat'));
  expect(writeText).toHaveBeenCalledWith('hello\nhttps://x.test/v/T');
  v.unmount();
  render(<ShareLinkBar url="https://x.test/v/T" />);
  expect(names()[0]).toBe('share-line');
  expect(new URL(whatsappHref('a\nb')).searchParams.get('text')).toBe('a\nb');
  const tg = new URL(telegramHref('hello\nhttps://x.test/v/T', 'https://x.test/v/T'));
  expect([tg.searchParams.get('url'), tg.searchParams.get('text')]).toEqual(['https://x.test/v/T', 'hello']);
});
