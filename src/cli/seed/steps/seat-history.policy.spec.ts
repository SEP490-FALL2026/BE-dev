import { roundHalfAway } from '../../../core/seat-month-cost';
import { dayOffset } from '../demo-dates';
import { emptyIds, type DemoRunContext } from '../demo-run.types';
import { SHARED_DEMO_V5 as F } from '../fixture/shared-demo-v5';
import { withHistory } from '../fixture/shared-demo-v5/history';
import { subscriptionTerms } from './catalog.steps';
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
import { departmentSpendOf, seatHistoryOf, seatsInMonth } from './seat-history.policy';
import {
  grantedOnOf,
  subscriptionMonthlyPriceOf,
  subscriptionPrimaryPlan,
  subscriptionStartDate,
} from './subscription-facts.policy';

const daysOf = (year: number): string[] => {
  const count = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 366 : 365;
  return Array.from({ length: count }, (_, offset) =>
    new Date(Date.UTC(year, 0, 1 + offset)).toISOString().slice(0, 10),
  );
};

const decemberDaysOf = (year: number): string[] =>
  Array.from({ length: 31 }, (_, offset) => `${year}-12-${String(offset + 1).padStart(2, '0')}`);

describe('seat-history.policy & withHistory (A3, Task 7)', () => {
  const H = withHistory(F);
  const JAN_8 = '2027-01-08';

  it('VD-7H1: computes exact 2025 and 2026 department seat-month spend on 2027-01-08', () => {
    const ctx = { fixture: H, today: JAN_8 };
    const spend2025 = departmentSpendOf(ctx, 2025);
    const spend2026 = departmentSpendOf(ctx, 2026);

    expect(Object.fromEntries(spend2025)).toEqual({
      ITO: 26_959_081,
      FIN: 13_132_000,
      ENG: 13_368_047,
      DES: 8_332_233,
      HCN: 386_033,
    });
    expect(Object.fromEntries(spend2026)).toEqual({
      ITO: 55_864_785,
      FIN: 23_195_000,
      ENG: 25_003_355,
      DES: 22_151_000,
      HCN: 9_643_097,
    });
    expect(idleCostOf(ctx, 2025, 12)).toBe(3_397_605);
    expect(idleCostOf(ctx, 2026, 12)).toBe(16_249_763);
  });

  it('VD-7H7 (unit): m365 seat history opens at 6, reaches 12, and steps +3 on 2026-12-01', () => {
    const ctx = { fixture: H, today: JAN_8 };
    const m365 = seatHistoryOf(ctx, 'm365', 'm365-business-standard');
    const finalSeats = m365.opening + m365.steps.reduce((sum, step) => sum + step.delta, 0);

    expect(m365.opening).toBe(6);
    expect(finalSeats).toBe(12);
    expect(m365.steps.at(-1)).toEqual({ effectiveOn: '2026-12-01', delta: 3 });
    expect(seatsInMonth(ctx, 'm365', 'm365-business-standard', '2025-01')).toBe(6);
    expect(seatsInMonth(ctx, 'm365', 'm365-business-standard', '2026-11')).toBe(9);
    expect(seatsInMonth(ctx, 'm365', 'm365-business-standard', '2026-12')).toBe(12);

    // Claude and subscriptions without history keep current quantity and no steps.
    expect(seatHistoryOf(ctx, 'claude', 'claude-team-standard')).toEqual({ opening: 4, steps: [] });
    expect(seatHistoryOf(ctx, 'claude', 'claude-team-premium')).toEqual({ opening: 2, steps: [] });
    expect(seatHistoryOf(ctx, 'canva-annual', 'canva-business-annual')).toEqual({ opening: 1, steps: [] });
    expect(seatHistoryOf({ fixture: F, today: JAN_8 }, 'm365', 'm365-business-standard')).toEqual({
      opening: 12,
      steps: [],
    });

    const m365Sub = H.subscriptions.find((s) => s.key === 'm365')!;
    const terms = subscriptionTerms(
      { fixture: H, today: JAN_8, ids: emptyIds() } as unknown as DemoRunContext,
      m365Sub,
      'plan-m365',
    ) as { lines: Array<{ quantity: number }>; startDate: string };
    expect(terms.startDate).toBe('2025-01-01');
    expect(terms.lines[0].quantity).toBe(6);
  });

  it('VD-7H10: keeps Jan reserve 34M, Feb..Dec ratio in [85%, 95%], ceiling <= 1.2x, and exact idle milestones with history', () => {
    expect(idleCostOf({ fixture: H, today: '2027-02-28' }, 2027, 1)).toBe(10_053_323);
    expect(idleCostOf({ fixture: H, today: '2027-06-30' }, 2027, 5)).toBe(12_883_581);
    expect(idleCostOf({ fixture: H, today: '2027-12-31' }, 2027, 11)).toBe(15_771_591);

    for (const year of [2027, 2028]) {
      for (const today of daysOf(year)) {
        const closed = lastClosedMonth(today);
        const reserve = poolReserveFor({ fixture: H, today });
        if (closed < 1) {
          expect(reserve).toBe(34_000_000);
        } else {
          const idle = idleCostOf({ fixture: H, today }, year, closed);
          const ratio = idle / reserve;
          expect(ratio).toBeGreaterThanOrEqual(0.85);
          expect(ratio).toBeLessThanOrEqual(0.95);
        }
        const allocated = H.budgets.reduce((sum, entry) => {
          const tight = tightPlanFor(H, entry.department, today);
          const base =
            tight?.base ??
            baseFor(H, entry.department, today)?.base ??
            tightBaseFor(H, entry.department, today) ??
            baseForFixedBudget(H, entry, today);
          const pct = tight?.reservePercent ?? entry.reserve?.percent ?? DEFAULT_RESERVE_PERCENT;
          return sum + base + Math.round((base * pct) / 100);
        }, 0);
        const ceiling = Math.max(Number(H.cycle.annualCeiling), currentYearCeilingFor(H, today, reserve));
        expect(ceiling).toBeGreaterThanOrEqual(allocated + reserve);
        expect(ceiling).toBeLessThanOrEqual((allocated + reserve) * 1.2);
      }
    }
  }, 60_000);

  it('VD-7H6: finds a valid tight budget for DES on every day of December 2027 and December 2028 with history', () => {
    for (const year of [2027, 2028]) {
      for (const today of decemberDaysOf(year)) {
        const plan = tightPlanFor(H, 'DES', today);
        expect(plan).not.toBeNull();
        expect(plan!.base).toBeGreaterThan(0);
      }
    }
  }, 60_000);

  it('VD-7A2b (with history): hits exact ITO milestones while keeping early-year milestones unchanged', () => {
    expect(baseFor(H, 'ITO', '2027-01-02')!.base).toBe(88_000_000);
    expect(baseFor(H, 'ITO', '2027-02-15')!.base).toBe(86_000_000);
    expect(baseFor(H, 'ITO', '2027-03-15')!.base).toBe(85_000_000);
    expect(baseFor(H, 'ITO', '2027-06-30')!.base).toBe(80_000_000);
    expect(baseFor(H, 'ITO', '2027-12-31')!.base).toBe(70_000_000);
    expect(baseFor(H, 'ITO', '2026-12-26')!.base).toBe(70_000_000);
  });

  it('VD-7H13 (unit): ChatGPT has 3 holders, 40% idle, and ranks 4th by month -1 idle cost on every January 2027 seed date', () => {
    const monthSummary = (today: string, subKey: string, month: string) => {
      const ctx = { fixture: H, today };
      const sub = H.subscriptions.find((candidate) => candidate.key === subKey)!;
      const year = Number(month.slice(0, 4));
      const monthNum = Number(month.slice(5, 7));
      const days = new Date(Date.UTC(year, monthNum, 0)).getUTCDate();
      const winStart = `${month}-01`;
      const winEnd = `${month}-${String(days).padStart(2, '0')}`;
      const start = subscriptionStartDate(ctx, sub);
      if (start > winEnd) return null;
      const activeFrom = start > winStart ? start : winStart;
      const activeDays = days - Number(activeFrom.slice(8, 10)) + 1;
      const seats = H.seats.filter((seat) => seat.subscription === sub.key);
      let holders = 0;
      let heldDays = 0n;
      for (const seat of seats) {
        const granted = grantedOnOf(ctx, seat);
        const from = granted > activeFrom ? granted : activeFrom;
        if (from > winEnd) continue;
        const end = seat.endInDays === undefined ? null : dayOffset(today, seat.endInDays);
        if (end && end <= winStart) continue;
        holders += 1;
        const last = end && end <= winEnd ? Number(end.slice(8, 10)) - 1 : days;
        const first = Number(from.slice(8, 10));
        if (last >= first) heldDays += BigInt(last - first + 1);
      }
      const lines = sub.lines
        ? sub.lines.map((line) => ({ planKey: line.plan, price: BigInt(line.monthlyUnitPrice.amount) }))
        : [{ planKey: subscriptionPrimaryPlan(sub), price: BigInt(subscriptionMonthlyPriceOf(sub)) }];
      let paidDays = 0n;
      let idleDays = 0n;
      let idleCost = 0n;
      for (let i = 0; i < lines.length; i++) {
        const qty = BigInt(seatsInMonth(ctx, sub.key, lines[i].planKey, month));
        const linePaid = BigInt(activeDays) * qty;
        const lineHeld = i === 0 ? heldDays : 0n;
        const lineIdle = linePaid > lineHeld ? linePaid - lineHeld : 0n;
        paidDays += linePaid;
        idleDays += lineIdle;
        idleCost += roundHalfAway(lineIdle * lines[i].price, BigInt(days));
      }
      return {
        key: sub.key,
        holders,
        paidDays,
        idleDays,
        idleCost,
        exceedsIdleRatio: idleDays * 10n > paidDays,
      };
    };

    for (let day = 1; day <= 31; day++) {
      const today = `2027-01-${String(day).padStart(2, '0')}`;
      const ctx = { fixture: H, today };
      const chatgpt = seatHistoryOf(ctx, 'chatgpt', 'chatgpt-team');
      expect(seatsInMonth(ctx, 'chatgpt', 'chatgpt-team', '2026-11')).toBe(5);
      expect(chatgpt.steps.at(-1)).toEqual({ effectiveOn: '2026-11-01', delta: 2 });
      expect(seatsInMonth(ctx, 'm365', 'm365-business-standard', '2026-11')).toBe(9);
      expect(seatsInMonth(ctx, 'm365', 'm365-business-standard', '2026-12')).toBe(12);

      for (const month of ['2026-11', '2026-12']) {
        const gpt = monthSummary(today, 'chatgpt', month)!;
        expect(gpt.holders).toBe(3);
        expect(gpt.idleDays * 100n).toBe(gpt.paidDays * 40n);
      }

      const overDec = H.subscriptions
        .filter((sub) => H.seats.some((seat) => seat.subscription === sub.key))
        .map((sub) => monthSummary(today, sub.key, '2026-12'))
        .filter((row): row is NonNullable<typeof row> => row !== null && row.exceedsIdleRatio);
      const gptDec = overDec.find((row) => row.key === 'chatgpt');
      expect(gptDec).toBeDefined();
      const higher = overDec.filter((row) => row.idleCost > gptDec!.idleCost);
      const tied = overDec.filter((row) => row.key !== 'chatgpt' && row.idleCost === gptDec!.idleCost);
      const lower = overDec.filter((row) => row.idleCost < gptDec!.idleCost);
      expect(higher).toHaveLength(3);
      expect(tied).toHaveLength(0);
      expect(lower.length).toBeGreaterThanOrEqual(1);
    }
  });
});
