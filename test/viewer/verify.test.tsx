import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import { ViewerGallery } from '../../src/viewer/ViewerGallery';
import { verifyPhotos } from '../../src/viewer/verify';
import { createSupabaseViewerClient } from '../../src/viewer/viewerClient';
import { historyText } from '../../src/admin/History';
import type { ViewerManifest } from '../../src/domain/viewer';

// jsdom では SHA-256 を計算できない。計算そのものは hash.test.ts で確かめている。
vi.mock('../../src/lib/hash', () => ({ sha256Hex: async (b: Blob) => `h:${b.size}` }));

const blob = (s: string) => new Blob([s]);
const hash = async (b: Blob) => `h:${b.size}`;
const at = '2026-12-25T01:00:00Z';

test('verifyPhotos trusts only the file itself and the value recorded on arrival', async () => {
  const r = await verifyPhotos(['a', 'b', 'c'], [{ hash: 'h:1', receivedAt: at }], async (u) => { if (u === 'c') throw new Error('404'); return blob(u === 'a' ? '1' : '22'); }, hash);
  expect(r).toEqual({ a: { state: 'same', receivedAt: at }, b: { state: 'different' }, c: { state: 'unknown' } });
});

const manifest = (...urls: string[]): ViewerManifest => ({ route: null, customer: 'C', date: null, containers: [{ containerNo: 'X-1', photos: urls.map((u) => ({ slotKey: 'free', label: '作業写真', thumbUrl: u, displayUrl: u, hash: 'forged' })) }] });
const show = (m: ViewerManifest, verify?: () => Promise<{ hash: string; receivedAt: string }[]>, q = '') => render(
  <MemoryRouter initialEntries={[`/v/T${q}`]}><Routes><Route path="/v/:token" element={<ViewerGallery client={{ bootstrap: async () => m, verify }} />} /></Routes></MemoryRouter>);

test('the reader can check the photos, and is told when they cannot be confirmed', async () => {
  vi.stubGlobal('fetch', async () => { throw new Error('offline'); });
  show(manifest('u1'), async () => []);
  fireEvent.click(await screen.findByRole('button', { name: '写真を照合する' }));
  expect(await screen.findByText('照合できない写真があります。時間をおいてもう一度お試しください。')).toBeInTheDocument();
  vi.unstubAllGlobals();
});

test('a replaced photo is called out, in the language of the reader', async () => {
  vi.stubGlobal('fetch', async () => ({ ok: true, blob: async () => blob('swapped') }));
  show(manifest('u1'), async () => [{ hash: 'original', receivedAt: at }], '?lang=en');
  fireEvent.click(await screen.findByRole('button', { name: 'Verify photos' }));
  expect(await screen.findByText('Some photos differ from what was received. Please contact the sender.')).toBeInTheDocument();
  expect(screen.getByText('Different')).toBeInTheDocument();
  vi.unstubAllGlobals();
});

test('no button where there is nothing to check against', async () => {
  show(manifest('u1'));
  expect(await screen.findByText('X-1')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: '写真を照合する' })).toBeNull();
});

test('viewer client asks for the recorded values by link', async () => {
  const calls: unknown[] = [];
  const c = createSupabaseViewerClient(async (n, p) => { calls.push([n, p]); return { data: [{ hash: 'x', received_at: at }], error: null }; });
  expect(await c.verify!('T')).toEqual([{ hash: 'x', receivedAt: at }]);
  expect(calls).toEqual([['viewer_verify', { p_token: 'T' }]]);
});

test('history reads as sentences and leaves internal changes out', () => {
  const h = (what: string, action: string, detail: Record<string, unknown>) => historyText({ at, actor: 'link', what, action, detail });
  expect(h('photos', 'create', { slot_key: 'free' })).toBe('写真を受信(作業写真)');
  expect(h('photos', 'update', { slot_key: ['free', 'unused'], hash: 'x' })).toMatch(/^写真の分類を変更\(作業写真 → /);
  expect(h('work_orders', 'update', { booking_no: [null, 'BK-9'] })).toBe('番号を変更(空欄 → BK-9)');
  expect(h('work_orders', 'update', { status: ['sent', 'published'] })).toBeNull();
  expect(h('share_links', 'update', { revoked: [false, true] })).toBe('リンクを停止');
});
