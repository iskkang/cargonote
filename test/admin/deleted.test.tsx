import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import { AdminConsole } from '../../src/admin/AdminConsole';
import { createInMemoryAdminRepo } from '../../src/admin/repo';
import { createSupabaseAdminRepo } from '../../src/admin/supabaseRepo';
import { createSupabaseWorkerClient } from '../../src/worker/workerClient';
import { createSupabaseDriverClient } from '../../src/worker/driverClient';
import { linkClient, supabase } from '../../src/lib/supabase';

const row = (name: RegExp) => screen.getAllByTestId('wo-row').find((r) => name.test(r.textContent ?? ''))!;
const del = (r: HTMLElement) => [...r.querySelectorAll('button')].find((b) => b.textContent === '削除')!;

test('a job shown to the customer stays, even after the link is withdrawn; an unsent one goes to the deleted list', async () => {
  const repo = createInMemoryAdminRepo();
  await repo.publish('wo-2', {} as never, { interim: true });
  await repo.revokePublication('wo-2');
  render(<AdminConsole repo={repo} />);
  await screen.findAllByTestId('wo-row');
  fireEvent.click(del(row(/青島/)));
  expect(await screen.findByText(/レポートを送った作業は削除できません/)).toBeInTheDocument();
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  fireEvent.click(del(row(/サンプル商事/)));
  const ok = screen.queryByRole('dialog')?.querySelector<HTMLButtonElement>('button:last-of-type');
  if (ok) fireEvent.click(ok);
  await waitFor(() => expect(screen.getAllByTestId('wo-row').length).toBe(1));
  fireEvent.click(screen.getByRole('button', { name: '削除した作業' }));
  expect((await screen.findByTestId('deleted-row')).textContent).toContain('サンプル商事');
});

test('the deleted list is read from the log the database wrote', async () => {
  const logs = [
    { entity_type: 'work_orders', action: 'delete', actor: 'a@mtl.example', created_at: '2026-12-25T00:00:00Z', detail: { booking_no: 'BK-1', customer: '東邦', containers: ['FBLU4204812'], photos: [{}, {}] } },
    { entity_type: 'photos', action: 'delete', actor: 'x', created_at: '2026-12-25T00:00:00Z', detail: null },
  ];
  const repo = createSupabaseAdminRepo({ select: async (t: string) => (t === 'audit_logs' ? logs : []) } as never);
  expect(await repo.listDeleted()).toEqual([{ at: '2026-12-25T00:00:00Z', actor: 'a@mtl.example', no: 'FBLU4204812', customer: '東邦', photos: 2 }]);
});

test('link pages never act as the office user logged in on the same phone', async () => {
  const office = vi.spyOn(supabase, 'rpc');
  const link = vi.spyOn(linkClient, 'rpc').mockResolvedValue({ data: null, error: null } as never);
  await createSupabaseWorkerClient().bootstrap('t');
  await createSupabaseDriverClient().bootstrap('t');
  expect(link).toHaveBeenCalledTimes(2);
  expect(office).not.toHaveBeenCalled();
});
