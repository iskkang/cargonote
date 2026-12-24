import { render, screen, fireEvent } from '@testing-library/react';
import { AdminConsole } from '../../src/admin/AdminConsole';
import { createInMemoryAdminRepo } from '../../src/admin/repo';

test('opens on the list of unfinished jobs', async () => {
  render(<AdminConsole />);
  expect(await screen.findByRole('heading', { name: '進行中の作業' })).toBeInTheDocument();
  expect((await screen.findAllByTestId('wo-row')).length).toBe(2);
});

test('作業を登録: the fields follow the chosen flow', async () => {
  render(<AdminConsole />);
  fireEvent.click(screen.getAllByRole('button', { name: '作業を登録' })[0]);
  expect(await screen.findByLabelText('AWB No.')).toBeInTheDocument();
  expect(screen.getByLabelText('搬入期限')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /輸出・海上 LCL/ }));
  expect(screen.getByLabelText('CFS CUT')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '輸入', pressed: false }));
  expect(screen.getByLabelText('配送予定日')).toBeInTheDocument();
});

test('輸出 and 輸入 list only their own jobs; stock starts empty', async () => {
  render(<AdminConsole />);
  fireEvent.click(screen.getByRole('button', { name: '輸出' }));
  expect(await screen.findByText('サンプル商事')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '輸入' }));
  expect(await screen.findByText('作業がありません')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '保管中の貨物' }));
  expect(await screen.findByText('保管中の貨物はありません')).toBeInTheDocument();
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

test('shows the company name, and explains itself when the account has no company', async () => {
  const { unmount } = render(<AdminConsole repo={{ ...createInMemoryAdminRepo(), getCompanyName: async () => 'テスト倉庫' }} />);
  expect(await screen.findByText('テスト倉庫')).toBeInTheDocument();
  unmount();
  render(<AdminConsole repo={{ ...createInMemoryAdminRepo(), getCompanyName: async () => null }} />);
  expect(await screen.findByRole('heading', { name: '会社が登録されていません' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: '作業を登録' })).toBeNull();
});
