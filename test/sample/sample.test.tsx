import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import { AppRoutes } from '../../src/routes';
import { buildReport } from '../../src/domain/requestText';
import { sampleManifest } from '../../src/sample/sampleData';
import { supabase } from '../../src/lib/supabase';

const open = (path: string) => render(<MemoryRouter initialEntries={[path]}><AppRoutes /></MemoryRouter>);

test('the LINE text tells number, seal, work days and the abnormality before the link is opened', async () => {
  const t = buildReport(await sampleManifest('export'), 'https://x.test/v/T');
  for (const s of ['番号:CSQU3054383', 'シール:SAMPLE01', 'Booking No.:SAMPLE-BK-0021', '写真:13枚(うち損傷・追加 1枚)', '検品:異常 1件', '・入荷検品 外装の状態 つぶれ、1個、下段の右角', 'https://x.test/v/T']) expect(t).toContain(s);
  expect(t).toMatch(/作業:入荷検品 \d+\/\d+、保管 \d+\/\d+、バンニング \d+\/\d+/);
  expect(t).not.toMatch(/\n\n\n/);
  expect(buildReport(await sampleManifest('import'), 'L')).toContain('238(予定 240、2 不足)');
});

test('sample pages open without login and are marked as fictional', async () => {
  open('/sample/report/import');
  expect(await screen.findByText(/貨物は架空のもの/)).toBeInTheDocument();
  expect(await screen.findByRole('heading', { name: /デバンニング/ })).toBeInTheDocument();
  expect(screen.queryByRole('checkbox')).toBeNull();
});

test('trying the worker sample never uploads a photo', async () => {
  const from = vi.spyOn(supabase.storage, 'from');
  open('/sample/work');
  fireEvent.click(await screen.findByRole('button', { name: /入荷検品/ }));
  const input = document.querySelector('input[type=file]') as HTMLInputElement;
  fireEvent.change(input, { target: { files: [new File(['x'], 'a.jpg', { type: 'image/jpeg' })] } });
  expect((await screen.findAllByText('1/3')).length).toBeGreaterThan(0);
  expect(from).not.toHaveBeenCalled();
});
