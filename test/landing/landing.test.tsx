import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { Landing } from '../../src/landing/Landing';

function renderLanding() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/admin" element={<div>ADMIN CONSOLE</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

test('covers the whole warehouse flow and labels the sample as fictional', () => {
  renderLanding();
  expect(screen.getByRole('heading', { level: 1, name: /倉庫に入ってから出るまで/ })).toBeInTheDocument();
  expect(screen.getByText(/架空のデータ/)).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'バンニング' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('tab', { name: '輸出・航空' }));
  expect(screen.getByRole('heading', { name: '空港へ搬出' })).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'バンニング' })).toBeNull();
});

test('login button navigates to /admin', () => {
  renderLanding();
  fireEvent.click(screen.getByRole('button', { name: 'ログイン' }));
  expect(screen.getByText('ADMIN CONSOLE')).toBeInTheDocument();
});
