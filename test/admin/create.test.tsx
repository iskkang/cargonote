import { render, screen, fireEvent } from '@testing-library/react';
import { CreateWorkOrder } from '../../src/admin/CreateWorkOrder';
import { createInMemoryAdminRepo } from '../../src/admin/repo';

test('creates a work order and shows a worker capture link', async () => {
  const repo = createInMemoryAdminRepo();
  render(<CreateWorkOrder repo={repo} defaultFlow="vanning" />);
  fireEvent.change(await screen.findByLabelText('コンテナ番号'), { target: { value: 'TCLU7654321' } });
  fireEvent.change(screen.getByLabelText(/担当者名/), { target: { value: '高橋' } });
  fireEvent.click(screen.getByRole('button', { name: /リンクを発行/ }));
  const link = await screen.findByTestId('worker-link');
  expect(link.textContent).toMatch(/\/p\/[A-Za-z0-9]+/);
  fireEvent.click(screen.getByRole('button', { name: /項目に沿って撮る/ }));
  expect(screen.getByTestId('worker-link').textContent).toMatch(/\/c\/[A-Za-z0-9]+/);
  fireEvent.click(screen.getByRole('button', { name: /^ドライバーへ送る/ }));
  expect((await screen.findByTestId('driver-link')).textContent).toMatch(/\/d\/[A-Za-z0-9]+/);
  expect(screen.queryByTestId('worker-link')).toBeNull();
});

test('disables the issue button until a container number is entered', async () => {
  const repo = createInMemoryAdminRepo();
  render(<CreateWorkOrder repo={repo} defaultFlow="vanning" />);
  const submit = await screen.findByRole('button', { name: /リンクを発行/ });
  expect(submit).toBeDisabled();
  fireEvent.change(screen.getByLabelText('コンテナ番号'), { target: { value: 'TCLU7654321' } });
  expect(submit).toBeEnabled();
});

test('a load plan seeds one container slot per planned container', async () => {
  const repo = createInMemoryAdminRepo();
  const plan = { containerLabel: "40' HQ", containerCount: 2, fills: [79, 24], cargoKinds: 3, cargoQty: 60, totalCbm: 90.5, totalWeight: 12000 };
  render(<CreateWorkOrder repo={repo} defaultFlow="vanning" plan={plan} />);
  const input = await screen.findByLabelText('コンテナ番号') as HTMLInputElement;
  expect(input.value).toBe("40' HQ #1, 40' HQ #2");
  expect(screen.getByText(/積付計画から引き継ぎ/)).toBeInTheDocument();
});

test('guides to add a customer when none exist', async () => {
  const empty = { ...createInMemoryAdminRepo(), listCustomers: async () => [] };
  render(<CreateWorkOrder repo={empty} />);
  expect(await screen.findByText(/先に取引先を登録してください/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /リンクを発行/ })).toBeDisabled();
});

test('can be requested by booking before the container number is known; the message is ready to send', async () => {
  const repo = createInMemoryAdminRepo();
  render(<CreateWorkOrder repo={repo} defaultFlow="vanning" />);
  fireEvent.change(await screen.findByLabelText('Booking No.'), { target: { value: 'BK123' } });
  fireEvent.change(screen.getByLabelText('CY CUT'), { target: { value: '2027-01-08' } });
  fireEvent.click(screen.getByLabelText(/まだ決まっていない/));
  fireEvent.click(screen.getByRole('button', { name: /リンクを発行/ }));
  const box = await screen.findByTestId('request-text') as HTMLTextAreaElement;
  expect(box.value).toContain('BK123');
  expect(box.value).toContain('1/8(金)');
  const last = (await repo.listWorkOrders()).pop()!;
  expect(last).toMatchObject({ bookingNo: 'BK123', cutDate: '2027-01-08' });
});

test('warns about a wrong ISO 6346 check digit but does not block', async () => {
  render(<CreateWorkOrder repo={createInMemoryAdminRepo()} defaultFlow="vanning" />);
  fireEvent.change(await screen.findByLabelText('コンテナ番号'), { target: { value: 'SMPU1002341' } });
  expect(screen.getByRole('alert').textContent).toContain('チェックデジット');
  expect(screen.getByRole('button', { name: /リンクを発行/ })).toBeEnabled();
});
