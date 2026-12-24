import { cutText, daysUntil, isUrgent, shortDate } from '../../src/domain/cut';
import { buildReminder, buildRequest } from '../../src/domain/requestText';
import { FLOWS, checkResults, progressOf } from '../../src/domain/flows';
import { stockCsv, storedDays } from '../../src/admin/StockList';
import { isPendingNo, pendingNos } from '../../src/domain/workKind';
import { sortByCut } from '../../src/admin/WorkOrderBoard';

const now = new Date(2026, 11, 31, 23, 50);

test('counts calendar days to CUT across a year boundary', () => {
  expect(daysUntil('2026-12-31', now)).toBe(0);
  expect(daysUntil('2027-01-01', now)).toBe(1);
  expect(shortDate('2027-01-08')).toBe('1/8(金)');
  expect([cutText('2026-12-30', now), cutText('2026-12-31', now), cutText('2027-01-01', now), cutText('2027-01-05', now)]).toEqual(['期限を過ぎています', '本日', '明日', 'あと5日']);
  expect(isUrgent('2027-01-02', now)).toBe(true);
  expect(isUrgent('2027-01-03', now)).toBe(false);
  expect(isUrgent(null, now)).toBe(false);
});

const base = { company: 'A社', person: '田中', kind: 'container' as const, flow: FLOWS.export_fcl, cargo: '部品 / 8 PLT', nos: pendingNos(1), requiredCount: 8, bookingNo: 'BK1', vessel: null, cutDate: '2027-01-08', warning: null, link: 'https://x.test/c/T' };

test('request text carries link, booking and CUT, and omits undecided numbers', () => {
  const s = buildRequest(base);
  expect(s).toContain('田中 様'); expect(s).toContain('BK1'); expect(s).toContain('1/8(金)'); expect(s).toContain(base.link);
  expect(s).not.toContain('番号未定'); expect(s).not.toContain('\n\n\n'); expect(s).not.toContain('null');
  expect(buildReminder(base, 3)).toContain('残り3枚');
});

test('pending numbers are recognised', () => {
  expect(pendingNos(2)).toHaveLength(2);
  expect(pendingNos(2).every(isPendingNo)).toBe(true);
  expect(isPendingNo('TCLU1234567')).toBe(false);
});

test('jobs are ordered by CUT, then work date, then undated', () => {
  const j = (id: string, cutDate: string | null, workDate: string | null) => ({ order: { id, cutDate, workDate } }) as never;
  expect(sortByCut([j('c', null, null), j('b', null, '2027-01-07'), j('a', '2027-01-05', null)]).map((x) => x.order.id)).toEqual(['a', 'b', 'c']);
});

test('every flow stage has shots, and request text names the stages and deadline', () => {
  expect(buildRequest(base)).toContain('入荷検品、保管、バンニング');
  const air = buildRequest({ ...base, kind: 'warehouse', flow: FLOWS.export_air });
  expect(air).toContain('AWB No.:BK1'); expect(air).toContain('搬入期限:1/8(金)'); expect(air).not.toContain('CY CUT');
  expect(buildRequest({ ...base, flow: FLOWS.import_lcl })).not.toContain('搬入前まで');
});

test('a different quantity counts as an abnormality only when the expected number is known', () => {
  const c = { 'arrival.qty': { v: '11' }, 'arrival.outer': { v: 'ng', note: '角つぶれ' }, 'arrival.label': { v: 'ok' } };
  expect(checkResults(FLOWS.export_air, c, 12).filter((r) => r.ng).map((r) => r.value)).toEqual(['11(予定 12、1 不足)', '異常あり:角つぶれ']);
  expect(checkResults(FLOWS.export_air, c, null).filter((r) => r.ng)).toHaveLength(1);
});

test('stage is done only with photos and checks; cargo is in stock between arrival and shipment', () => {
  const slot = (key: string) => ({ key, label: key, instruction: '', required: true });
  const tpl = { id: 't', name: '', carrier: null, route: null, anchorType: 'control_no', minCount: 0, warningText: null, rules: { flow: 'export_air' },
    requiredPhotos: ['wh_arrival', 'wh_quantity', 'wh_label', 'wh_stored', 'wh_out', 'wh_loaded'].map(slot) };
  const order = { status: 'sent', cargoQty: 12 } as never;
  const ph = (slotKey: string) => ({ containerId: 'c', slotKey, status: 'uploaded', capturedAt: '2026-12-20T01:00:00Z' }) as never;
  const arrived = ['wh_arrival', 'wh_quantity', 'wh_label'].map(ph);
  const box = (checks: object) => [{ id: 'c', workOrderId: 'o', containerNo: 'A', sealNo: null, workerMemo: null, checks }] as never;
  const ok = { 'arrival.qty': { v: '12' }, 'arrival.label': { v: 'ok' }, 'arrival.outer': { v: 'ok' }, 'arrival.pack': { v: 'ok' } };
  expect(progressOf(tpl, order, box({}), arrived)).toMatchObject({ inStock: false, current: { key: 'arrival' } });
  expect(progressOf(tpl, order, box({ ...ok, 'storage.place': { v: 'A-3' } }), arrived)).toMatchObject({ inStock: true, place: 'A-3', ngCount: 0, current: { key: 'storage' } });
  const all = [...arrived, ...['wh_stored', 'wh_out', 'wh_loaded'].map(ph)];
  const done = { ...ok, 'storage.place': { v: 'A-3' }, 'truck.qty': { v: '12' }, 'truck.state': { v: 'ok' }, 'truck.no': { v: '1' } };
  expect(progressOf(tpl, order, box(done), all)).toMatchObject({ inStock: false, current: null });
});

test('storage days count the arrival day as day one', () => {
  expect(storedDays(new Date(2026, 11, 30, 23, 0).toISOString(), new Date(2027, 0, 1, 0, 5))).toBe(3);
});

test('abnormality text joins kind, quantity and note', () => {
  expect(checkResults(FLOWS.export_air, { 'arrival.outer': { v: 'ng', kind: '水ぬれ', qty: '2', note: '下段' } }, null)[0].value).toBe('異常あり:水ぬれ、2個、下段');
});

test('stock csv quotes values and neutralises spreadsheet formulas', () => {
  const row = { order: { cargoName: '=1+1', cargoQty: 3, bookingNo: 'a"b' }, containerNo: 'IN-1', flow: FLOWS.storage, customerName: 'X', damageCount: 0, progress: { place: 'A-1', arrivedAt: null, ngCount: 1 } } as never;
  const line = stockCsv([row]).split('\r\n')[1];
  expect(line).toContain('"\'=1+1"'); expect(line).toContain('"a""b"');
});
