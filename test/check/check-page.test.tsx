import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import { CheckPage } from '../../src/check/CheckPage';
import type { CheckClient, CheckJob, CheckPhoto } from '../../src/check/checkClient';
import { ReviewPanel } from '../../src/admin/ReviewPanel';
import { createInMemoryAdminRepo } from '../../src/admin/repo';
import { historyText } from '../../src/admin/History';

function fake(photos: Partial<CheckPhoto>[], pin: string | null = null) {
  let cur = pin;
  const job: CheckJob = { nos: ['IN-9'], bookingNo: 'BK-1', cargoName: '機械部品', cargoQty: 5, cargoUnit: 'CT', workerToken: 'W1', photos: photos.map((p, i) => ({ id: `p${i}`, slotKey: 'free', thumb: `t${i}`, display: `d${i}`, capturedAt: null, state: 'pending', reason: null, ...p })) };
  const client: CheckClient = {
    status: async (t) => (t === 'T' ? (cur ? 'set' : 'new') : null),
    open: async (_t, p) => { if (cur && cur !== p) return { state: 'wrong' }; cur = p; return { state: 'ok', key: 'K' }; },
    list: async (k) => (k === 'K' ? structuredClone(job) : null),
    decide: vi.fn(async (_k: string, s: string[], x: { id: string; reason: string }[]) => { job.photos.forEach((p) => { if (s.includes(p.id)) p.state = 'sent'; const e = x.find((y) => y.id === p.id); if (e) { p.state = 'excluded'; p.reason = e.reason; } }); }),
    urls: async (_k, ps) => Object.fromEntries(ps.map((p) => [p, `u/${p}`])),
  };
  return client;
}
const show = (client: CheckClient, t = 'T') => render(<MemoryRouter initialEntries={[`/k/${t}`]}><Routes><Route path="/k/:token" element={<CheckPage client={client} />} /></Routes></MemoryRouter>);
beforeEach(() => localStorage.clear());

test('the broker sets a PIN once, leaves photos out with a reason and sends the rest', async () => {
  const client = fake([{}, { slotKey: 'damage' }, {}]);
  const { unmount } = show(client);
  const [a, b] = [await screen.findByLabelText(/^暗証番号/), screen.getByLabelText(/もう一度/)];
  fireEvent.change(a, { target: { value: '１２３４' } }); fireEvent.change(b, { target: { value: '9999' } });
  fireEvent.click(screen.getByRole('button', { name: '決めて開く' }));
  expect(screen.getByRole('alert')).toHaveTextContent('一致しません');
  fireEvent.change(b, { target: { value: '1234' } });
  fireEvent.click(screen.getByRole('button', { name: '決めて開く' }));
  const tiles = await screen.findAllByTestId('photo-pending');
  fireEvent.click(within(tiles[1]).getByRole('button', { name: '送らない' }));
  fireEvent.change(screen.getByLabelText('送らない理由'), { target: { value: '撮り直し' } });
  fireEvent.click(screen.getByRole('button', { name: '2枚を MTL Japan へ送る' }));
  expect(screen.getByText(/うち傷んだ箇所 1枚/)).toBeInTheDocument();
  expect(client.decide).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'はい、送る' }));
  await waitFor(() => expect(screen.getAllByTestId('photo-sent')).toHaveLength(2));
  expect(client.decide).toHaveBeenCalledWith('K', ['p0', 'p2'], [{ id: 'p1', reason: '撮り直し' }]);
  fireEvent.click(within(screen.getByTestId('photo-excluded')).getByRole('button', { name: '送る' }));
  await waitFor(() => expect(screen.getAllByTestId('photo-sent')).toHaveLength(3));
  unmount(); show(client);
  expect(await screen.findByText(/送った写真 3枚/)).toBeInTheDocument();
});

test('a wrong PIN, a bad link and a lost connection each say what to do', async () => {
  const a = show(fake([], '4821'));
  fireEvent.change(await screen.findByLabelText('暗証番号'), { target: { value: '0000' } });
  fireEvent.click(screen.getByRole('button', { name: '開く' }));
  expect(await screen.findByText('暗証番号が違います。')).toBeInTheDocument(); a.unmount();
  const b = show(fake([]), 'X'); expect(await screen.findByText('このリンクは使えません')).toBeInTheDocument(); b.unmount();
  show({ ...fake([]), status: async () => { throw new Error('x'); } });
  expect(await screen.findByRole('button', { name: '再読み込み' })).toBeInTheDocument();
});

test('the office makes the link only after reading what it changes, and sees counts and reasons', async () => {
  const repo = createInMemoryAdminRepo();
  const none = async () => ({});
  render(<ReviewPanel workOrderId="wo-2" repo={repo} onBack={() => {}} thumbUrls={none} signViewer={none} />);
  fireEvent.click(await screen.findByRole('button', { name: /^乙仲に確認してもらう/ }));
  const make = await screen.findByRole('button', { name: '確認用リンクをつくる' });
  expect(await repo.getCheckerToken('wo-2')).toBeNull();
  repo.listChecks = async () => [{ orderId: 'wo-2', opened: true, pending: 1, sent: 3, excluded: 2, excludedDamage: 1, reasons: [{ reason: 'ぶれ・重複', n: 2 }] }];
  fireEvent.click(make);
  expect((await screen.findByTestId('checker-link')).textContent).toMatch(/\/k\/\w{20}$/);
  const st = await screen.findByTestId('check-status');
  expect(st).toHaveTextContent('確認待ちの写真 1枚'); expect(st).toHaveTextContent('ぶれ・重複 2枚'); expect(st).toHaveTextContent('傷んだ箇所の写真が 1枚');
  expect(historyText({ at: '', actor: 'checker', what: 'check', action: 'send', detail: { sent: 3, excluded: 2 } })).toBe('乙仲が写真を確認(送付 3枚、除外 2枚)');
});
