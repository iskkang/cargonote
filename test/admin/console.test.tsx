import { render, screen, fireEvent } from '@testing-library/react';
import { AdminConsole } from '../../src/admin/AdminConsole';

test('opens on the list of unfinished jobs', async () => {
  render(<AdminConsole />);
  expect(await screen.findByRole('heading', { name: '進行中の作業' })).toBeInTheDocument();
  expect((await screen.findAllByTestId('wo-row')).length).toBe(2);
});

test('作業を登録 shows the form, and warehouse jobs hide shipping fields', async () => {
  render(<AdminConsole />);
  fireEvent.click(screen.getAllByRole('button', { name: '作業を登録' })[0]);
  expect(await screen.findByLabelText('CY CUT')).toBeInTheDocument();
  expect(screen.getByText('撮影する方に見える内容')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '倉庫作業', pressed: false }));
  expect(screen.queryByLabelText('CY CUT')).toBeNull();
  expect(screen.getByLabelText(/管理番号/)).toBeInTheDocument();
});

test('コンテナ作業 and 倉庫作業 list only their own kind', async () => {
  render(<AdminConsole />);
  fireEvent.click(screen.getByRole('button', { name: 'コンテナ作業' }));
  expect(await screen.findByText('サンプル商事')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '倉庫作業' }));
  expect(await screen.findByText('作業がありません')).toBeInTheDocument();
});

test('取引先 nav switches to the customer manager view', async () => {
  render(<AdminConsole />);
  fireEvent.click(screen.getByRole('button', { name: /^取引先$/ }));
  expect(await screen.findByText(/青島パートナー/)).toBeInTheDocument();
});

test('レポート nav shows the published-reports list', async () => {
  render(<AdminConsole />);
  fireEvent.click(screen.getByRole('button', { name: /レポート/ }));
  expect(await screen.findByText(/発行されたレポートがありません/)).toBeInTheDocument();
});
