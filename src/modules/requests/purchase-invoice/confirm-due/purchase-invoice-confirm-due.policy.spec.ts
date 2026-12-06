import {
  confirmDueOnOf,
  confirmDueSummaryOf,
  nonWorkingWindowDays,
  overdueCutoffUtc,
} from './purchase-invoice-confirm-due.policy';

const TZ = 'Asia/Ho_Chi_Minh';
const EMPTY = new Set<string>();

describe('purchase-invoice-confirm-due.policy', () => {
  it('matches SPEC §5 example: Thu 2026-12-03 + 5 working days -> due Thu 2026-12-10, overdue Fri 2026-12-11', () => {
    const submittedAt = new Date('2026-12-03T03:00:00.000Z'); // 10:00 VN
    expect(confirmDueOnOf(submittedAt, 5, EMPTY, TZ)).toBe('2026-12-10');
    expect(confirmDueSummaryOf({ state: 'SUBMITTED', submittedAt }, 5, EMPTY, TZ, '2026-12-10')).toEqual({
      confirmDueOn: '2026-12-10',
      confirmOverdue: false,
    });
    expect(confirmDueSummaryOf({ state: 'SUBMITTED', submittedAt }, 5, EMPTY, TZ, '2026-12-11')).toEqual({
      confirmDueOn: '2026-12-10',
      confirmOverdue: true,
    });
    expect(confirmDueSummaryOf({ state: 'CONFIRMED', submittedAt }, 5, EMPTY, TZ, '2026-12-11')).toEqual({
      confirmDueOn: null,
      confirmOverdue: false,
    });
  });

  it('respects organization timezone around midnight VN (23:30 vs 00:30, M15)', () => {
    // 2026-12-03 23:30 VN = 2026-12-03T16:30:00Z -> submitted on 2026-12-03 -> due 2026-12-10 -> overdue on 2026-12-11
    const lateThu = new Date('2026-12-03T16:30:00.000Z');
    // 2026-12-04 00:30 VN = 2026-12-03T17:30:00Z -> submitted on 2026-12-04 -> due 2026-12-11 -> NOT overdue on 2026-12-11
    const earlyFri = new Date('2026-12-03T17:30:00.000Z');
    const cutoff = overdueCutoffUtc('2026-12-11', 5, EMPTY, TZ);

    expect(lateThu < cutoff).toBe(true);
    expect(earlyFri < cutoff).toBe(false);
    expect(confirmDueOnOf(lateThu, 5, EMPTY, TZ)).toBe('2026-12-10');
    expect(confirmDueOnOf(earlyFri, 5, EMPTY, TZ)).toBe('2026-12-11');
  });

  it('uses 2N + 30 calendar days for the non-working-date lookup window (M8)', () => {
    expect(nonWorkingWindowDays(5)).toBe(40);
    expect(nonWorkingWindowDays(30)).toBe(90);
  });
});
