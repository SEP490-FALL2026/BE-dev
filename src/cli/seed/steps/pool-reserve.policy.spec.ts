import { SHARED_DEMO_V5 as F } from '../fixture/shared-demo-v5';
import {
  baseFor,
  baseForFixedBudget,
  currentYearCeilingFor,
  DEFAULT_RESERVE_PERCENT,
  lastClosedMonth,
  tightBaseFor,
  tightPlanFor,
} from './budget-targets';
import { idleCostOf, poolReserveFor } from './pool-reserve.policy';

const daysOf = (year: number): string[] => {
  const count = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 366 : 365;
  return Array.from({ length: count }, (_, offset) =>
    new Date(Date.UTC(year, 0, 1 + offset)).toISOString().slice(0, 10),
  );
};

describe('pool-reserve.policy (A11, VD-7A12)', () => {
  it('VD-7A12: computes exact idle cost milestones across 2026 and 2027', () => {
    expect(idleCostOf({ fixture: F, today: '2027-02-28' }, 2027, 1)).toBe(10_053_323);
    expect(idleCostOf({ fixture: F, today: '2027-03-31' }, 2027, 2)).toBe(20_347_429);
    expect(idleCostOf({ fixture: F, today: '2027-05-03' }, 2027, 4)).toBe(39_536_968);
    expect(idleCostOf({ fixture: F, today: '2027-06-30' }, 2027, 5)).toBe(30_611_581);
    expect(idleCostOf({ fixture: F, today: '2026-12-26' }, 2026, 11)).toBe(30_539_000);
  });

  it('does not count held days in later months for a seat whose endInDays ended before that month', () => {
    const today = '2027-03-15';
    const baseIdle = idleCostOf({ fixture: F, today }, 2027, 2);
    const endedFixture = {
      ...F,
      seats: F.seats.map((seat) =>
        seat.subscription === 'jira' && seat.holder === 'NV-ITA1' ? { ...seat, endInDays: -55 } : seat,
      ),
    };
    // Jira seat price = 212_000/month. Ending 2027-01-19 leaves 13 idle days in Jan (13/31) and full 28/28 days in Feb.
    const janDelta = Math.round((13 * 212_000) / 31);
    expect(idleCostOf({ fixture: endedFixture, today }, 2027, 2) - baseIdle).toBe(janDelta + 212_000);
  });

  it('VD-7A12: keeps Jan at 34M, keeps Feb..Dec idle ratio in [85%, 95%], and keeps ceiling <= 1.2x across 2027 and 2028', () => {
    for (const year of [2027, 2028]) {
      for (const today of daysOf(year)) {
        const closed = lastClosedMonth(today);
        const reserve = poolReserveFor({ fixture: F, today });
        if (closed < 1) {
          expect(reserve).toBe(34_000_000);
        } else {
          const idle = idleCostOf({ fixture: F, today }, year, closed);
          const ratio = idle / reserve;
          expect(ratio).toBeGreaterThanOrEqual(0.85);
          expect(ratio).toBeLessThanOrEqual(0.95);
        }
        const allocated = F.budgets.reduce((sum, entry) => {
          const tight = tightPlanFor(F, entry.department, today);
          const base =
            tight?.base ??
            baseFor(F, entry.department, today)?.base ??
            tightBaseFor(F, entry.department, today) ??
            baseForFixedBudget(F, entry, today);
          const pct = tight?.reservePercent ?? entry.reserve?.percent ?? DEFAULT_RESERVE_PERCENT;
          return sum + base + Math.round((base * pct) / 100);
        }, 0);
        const ceiling = Math.max(Number(F.cycle.annualCeiling), currentYearCeilingFor(F, today, reserve));
        expect(ceiling).toBeGreaterThanOrEqual(allocated + reserve);
        expect(ceiling).toBeLessThanOrEqual((allocated + reserve) * 1.2);
      }
    }
  }, 60_000);
});
