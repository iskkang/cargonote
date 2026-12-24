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

test('explains the job, labels the sample as fictional, and lists the 8 container shots', () => {
  renderLanding();
  expect(screen.getByRole('heading', { level: 1, name: /CUT までにそろえる/ })).toBeInTheDocument();
  expect(screen.getByText(/架空のデータ/)).toBeInTheDocument();
  expect(screen.getByText('CSC プレート')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('tab', { name: /倉庫作業/ }));
  expect(screen.getByText('ケースマーク')).toBeInTheDocument();
});

test('login button navigates to /admin', () => {
  renderLanding();
  fireEvent.click(screen.getByRole('button', { name: 'ログイン' }));
  expect(screen.getByText('ADMIN CONSOLE')).toBeInTheDocument();
});
