import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import { Join, defaultJoinDeps, type JoinDeps } from '../../src/auth/Join';
import { AdminConsole } from '../../src/admin/AdminConsole';
import { createInMemoryAdminRepo } from '../../src/admin/repo';
import { supabase } from '../../src/lib/supabase';

function open(over: Partial<JoinDeps> = {}) {
  const deps: JoinDeps = { company: async () => 'MTL Japan', join: vi.fn(async () => 'joined' as const), ...over };
  render(<MemoryRouter initialEntries={['/join/abc?id=mtljapan']}><Routes><Route path="/join/:code" element={<Join deps={deps} />} /><Route path="/admin" element={<div>OFFICE</div>} /></Routes></MemoryRouter>);
  return deps;
}
const fill = (pw: string, again = pw) => {
  fireEvent.change(screen.getByLabelText(/パスワード/), { target: { value: pw } });
  fireEvent.change(screen.getByLabelText(/もう一度/), { target: { value: again } });
  fireEvent.click(screen.getByRole('button', { name: '登録する' }));
};

test('the suggested ID is filled in; a password opens the office', async () => {
  const deps = open();
  expect(await screen.findByLabelText('ID')).toHaveValue('mtljapan');
  fill('short'); expect(screen.getByRole('alert')).toHaveTextContent('8 文字以上');
  fill('longenough', 'different'); expect(screen.getByRole('alert')).toHaveTextContent('一致しません');
  expect(deps.join).not.toHaveBeenCalled();
  fill('longenough');
  expect(await screen.findByText('OFFICE')).toBeInTheDocument();
  expect(deps.join).toHaveBeenCalledWith('abc', 'mtljapan', 'longenough');
});

test('a used link and a taken ID are explained', async () => {
  open({ join: async () => 'taken' });
  await screen.findByLabelText('ID'); fill('longenough');
  expect(await screen.findByText(/この ID は使われています/)).toBeInTheDocument();
});
test('a used link says so', async () => {
  open({ company: async () => null });
  expect(await screen.findByText('このリンクは使えません')).toBeInTheDocument();
});

test('the server answer for a taken ID is read correctly', async () => {
  const s = vi.spyOn(supabase.auth, 'signUp');
  s.mockResolvedValue({ data: { user: { identities: [] }, session: null }, error: null } as never);
  expect(await defaultJoinDeps.join('c', 'Aya', 'longenough')).toBe('taken');
  expect(s).toHaveBeenCalledWith({ email: 'aya@id.mtlship.com', password: 'longenough', options: { data: { invite: 'c' } } });
  s.mockResolvedValue({ data: { user: { identities: [{}] }, session: {} }, error: null } as never);
  expect(await defaultJoinDeps.join('c', 'aya', 'longenough')).toBe('joined');
});

test('the office can list members and issue a link', async () => {
  render(<AdminConsole repo={createInMemoryAdminRepo()} />);
  fireEvent.click(screen.getByRole('button', { name: 'メンバー' }));
  expect((await screen.findByTestId('member-row')).textContent).toContain('sample');
  fireEvent.click(screen.getByRole('button', { name: 'メンバーを追加' }));
  await waitFor(() => expect(screen.getByTestId('invite-link').textContent).toMatch(/\/join\/sample$/));
});
