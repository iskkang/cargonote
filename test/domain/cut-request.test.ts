import { cutText, daysUntil, isUrgent, shortDate } from '../../src/domain/cut';
import { buildReminder, buildRequest } from '../../src/domain/requestText';
import { isPendingNo, pendingNos } from '../../src/domain/workKind';
import { sortByCut } from '../../src/admin/WorkOrderBoard';

const now = new Date(2026, 11, 31, 23, 50);

test('counts calendar days to CUT across a year boundary', () => {
  expect(daysUntil('2026-12-31', now)).toBe(0);
  expect(daysUntil('2027-01-01', now)).toBe(1);
  expect(shortDate('2027-01-08')).toBe('1/8(金)');
  expect([cutText('2026-12-30', now), cutText('2026-12-31', now), cutText('2027-01-01', now), cutText('2027-01-05', now)]).toEqual(['CUT 済み', '本日 CUT', '明日 CUT', 'あと5日']);
  expect(isUrgent('2027-01-02', now)).toBe(true);
  expect(isUrgent('2027-01-03', now)).toBe(false);
  expect(isUrgent(null, now)).toBe(false);
});

const base = { company: 'A社', person: '田中', kind: 'container' as const, nos: pendingNos(1), requiredCount: 8, bookingNo: 'BK1', vessel: null, cutDate: '2027-01-08', warning: null, link: 'https://x.test/c/T' };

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
