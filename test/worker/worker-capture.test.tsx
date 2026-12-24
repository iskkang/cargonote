import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { createInMemoryAdminRepo } from '../../src/admin/repo';
import { createInMemoryWorkerClient } from '../../src/worker/workerClient';
import { WorkerCapture } from '../../src/worker/WorkerCapture';

function renderAt(token: string) {
  return render(
    <MemoryRouter initialEntries={[`/c/${token}`]}>
      <Routes><Route path="/c/:token" element={<WorkerCapture />} /></Routes>
    </MemoryRouter>,
  );
}

test('intro step shows container plate, a required slot, and the warning', async () => {
  renderAt('demotoken123');
  expect(await screen.findByText(/FBLU 420481/)).toBeInTheDocument();  // plate (ISO check digit split)
  expect(screen.getByText(/空コンテナ/)).toBeInTheDocument();          // a required slot label
  expect(screen.getByText(/返送/)).toBeInTheDocument();                 // TCR warning
});

test('the start-capture button opens the grouped checklist', async () => {
  renderAt('demotoken123');
  fireEvent.click(await screen.findByRole('button', { name: /撮影を開始/ }));
  expect(await screen.findByText(/撮影チェックリスト/)).toBeInTheDocument();
  expect(screen.getByText(/搬入/)).toBeInTheDocument();                 // phase group header
});

test('checklist → submit-check → submit shows the completion dialog', async () => {
  renderAt('demotoken123');
  fireEvent.click(await screen.findByRole('button', { name: /撮影を開始/ }));
  fireEvent.click(await screen.findByRole('button', { name: /提出前の確認/ }));
  fireEvent.click(await screen.findByRole('button', { name: /提出/ }));   // "このまま提出" (nothing captured)
  expect(await screen.findByText(/送信が完了しました/)).toBeInTheDocument();
  // 閉じられないボタンは置かない — 画面を閉じる案内だけを出す。
  expect(screen.queryByRole('button', { name: /^確認$/ })).toBeNull();
  expect(screen.getByText(/この画面はそのまま閉じてください/)).toBeInTheDocument();
});

test('shows an error for an unknown token', async () => {
  renderAt('bad');
  expect(await screen.findByText(/リンクが正しくありません/)).toBeInTheDocument();
});

test('checklist rows show Japanese text by key even when the stored label is Korean', async () => {
  const slot = (key: string, label: string, instruction: string) => ({ key, label, instruction, required: true });
  const client = {
    bootstrap: async () => ({
      order: { id: 'o1', assigneeName: '', workDate: '', assigneeContact: '' },
      template: { id: 't1', name: 'x', carrier: null, route: 'TSR', anchorType: 'container_no', minCount: 2, warningText: null, rules: {},
        requiredPhotos: [slot('empty', '빈 컨테이너', '번호 보이게'), slot('seal', '씰 근접', '씰 번호 판독 가능하게')] },
      containers: [{ id: 'c1', containerNo: 'TEST0000001' }],
    }),
    listPhotos: async () => [], updateContainer: async () => {},
  };
  render(
    <MemoryRouter initialEntries={['/c/tok']}>
      {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
      <Routes><Route path="/c/:token" element={<WorkerCapture client={client as any} />} /></Routes>
    </MemoryRouter>,
  );
  fireEvent.click(await screen.findByRole('button', { name: /撮影を開始/ }));
  expect(await screen.findByText('空コンテナ')).toBeInTheDocument();
  expect(screen.getByText('シール番号が読み取れるように')).toBeInTheDocument();
  expect(screen.queryByText(/빈 컨테이너|씰 근접|번호 보이게/)).toBeNull();
});

test('worker enters container and seal numbers', async () => {
  const saved: unknown[] = [];
  const client = {
    bootstrap: async () => ({
      order: { id: 'o1', assigneeName: '', workDate: null },
      template: { id: 't1', name: 'x', carrier: null, route: '輸出', anchorType: 'container_no', minCount: 0, warningText: null, rules: {}, requiredPhotos: [] },
      containers: [{ id: 'c1', containerNo: '番号未定', sealNo: null }],
    }),
    listPhotos: async () => [], updateContainer: async (...a: unknown[]) => { saved.push(a); }, saveChecks: async () => {},
  };
  render(
    <MemoryRouter initialEntries={['/c/tok']}>
      {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
      <Routes><Route path="/c/:token" element={<WorkerCapture client={client as any} />} /></Routes>
    </MemoryRouter>,
  );
  fireEvent.click(await screen.findByRole('button', { name: /撮影を開始/ }));
  fireEvent.change(await screen.findByLabelText(/コンテナ番号/), { target: { value: 'smpu 1002340' } });
  fireEvent.change(screen.getByLabelText(/シール番号/), { target: { value: 'SL1' } });
  fireEvent.click(screen.getByRole('button', { name: '番号を保存' }));
  expect(await screen.findByText('保存しました。')).toBeInTheDocument();
  expect(saved).toEqual([['tok', 'c1', { containerNo: 'SMPU1002340', sealNo: 'SL1' }]]);
});

test('staged job: pick a stage, record checks, and only that stage is asked for at submission', async () => {
  const repo = createInMemoryAdminRepo();
  const { order, workerToken } = await repo.createWorkOrder({ customerId: 'cust-mtl', templateId: 'tpl-export_air', containerNos: ['IN-1'], workDate: null, assigneeName: '', assigneeContact: '', cargoQty: 12, cargoUnit: 'CT' });
  render(
    <MemoryRouter initialEntries={[`/c/${workerToken}`]}>
      <Routes><Route path="/c/:token" element={<WorkerCapture client={createInMemoryWorkerClient(repo)} />} /></Routes>
    </MemoryRouter>,
  );
  fireEvent.click(await screen.findByRole('button', { name: /入荷検品/ }));
  expect(screen.queryByText('トラック積込後')).toBeNull();
  fireEvent.change(screen.getByLabelText(/実際の個数/), { target: { value: '11' } });
  expect(screen.getByRole('alert').textContent).toContain('予定より 1 不足です');
  fireEvent.click(screen.getAllByRole('button', { name: '異常あり' })[1]);
  fireEvent.click(screen.getByRole('button', { name: 'つぶれ' }));
  expect(screen.getByText(/異常のある箇所の接写/)).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('外装の状態の内容'), { target: { value: '角つぶれ' } });
  fireEvent.click(screen.getByRole('button', { name: '検品結果を保存' }));
  expect(await screen.findByText('保存しました。')).toBeInTheDocument();
  const s = (await repo.listWorkOrderSummaries()).find((x) => x.order.id === order.id)!;
  expect(s.progress.ngCount).toBe(2);
  fireEvent.click(screen.getByRole('button', { name: '提出前の確認' }));
  expect(screen.getByText('写真が3枚、検品項目が2件 残っています')).toBeInTheDocument();
});
