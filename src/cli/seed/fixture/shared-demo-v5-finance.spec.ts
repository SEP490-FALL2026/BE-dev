import { SHARED_DEMO_V5 } from './shared-demo-v5';
import { SHARED_DEMO_V5_FINANCE as F } from './shared-demo-v5/finance';
import {
  baseFor,
  currentYearCeilingFor,
  DEFAULT_RESERVE_PERCENT,
  nextYearProposedAmount,
  tightPlanFor,
} from '../steps/budget-targets';
import { poolReserveFor } from '../steps/pool-reserve.policy';

describe('shared dataset v5: the budget (SEED-TABLE §2, §3.9)', () => {
  it('VD-12: sets realistic annualCeiling and sharedPoolReserve for D0 and Y+1 (1.15x rounded up to million)', () => {
    const today = '2026-12-05';
    const allocatedD0 = F.budgets.reduce((sum, entry) => {
      const tight = tightPlanFor(SHARED_DEMO_V5, entry.department, today);
      const base = tight?.base ?? baseFor(SHARED_DEMO_V5, entry.department, today)?.base ?? Number(entry.base);
      const pct = tight?.reservePercent ?? entry.reserve?.percent ?? DEFAULT_RESERVE_PERCENT;
      return sum + base + Math.round((base * pct) / 100);
    }, 0);
    const d0Reserve = poolReserveFor({ fixture: SHARED_DEMO_V5, today });
    const d0Ceiling = Math.max(Number(F.cycle.annualCeiling), currentYearCeilingFor(SHARED_DEMO_V5, today, d0Reserve));
    expect(Number(F.cycle.annualCeiling)).toBe(150_000_000);
    expect(d0Ceiling).toBeGreaterThanOrEqual(allocatedD0 + d0Reserve);
    expect(d0Ceiling).toBeLessThanOrEqual((allocatedD0 + d0Reserve) * 1.2);
    expect(d0Reserve).toBeLessThanOrEqual(d0Ceiling * 0.25);

    const allocatedY1 = F.nextYear.reduce((sum, entry) => {
      const base = nextYearProposedAmount(SHARED_DEMO_V5, entry.department);
      const pct = F.budgets.find((b) => b.department === entry.department)?.reserve?.percent ?? DEFAULT_RESERVE_PERCENT;
      return sum + base + Math.round((base * pct) / 100);
    }, 0);
    const y1Ceiling = Number(F.nextCycle.annualCeiling);
    const y1Reserve = Number(F.nextCycle.sharedPoolReserve);
    expect(y1Ceiling).toBeGreaterThanOrEqual(allocatedY1 + y1Reserve);
    expect(y1Ceiling).toBeLessThanOrEqual((allocatedY1 + y1Reserve) * 1.2);
    expect(y1Reserve).toBeLessThanOrEqual(y1Ceiling * 0.1);
  });

  it('gives one approved budget of the year per cost centre, with the amounts of SEED-TABLE §2', () => {
    const base = (dept: string) => F.budgets.find((b) => b.department === dept)!.base;
    expect(F.budgets).toHaveLength(5);
    expect(base('ENG')).toBe('90000000');
    expect(base('DES')).toBe('52000000');
    expect(base('FIN')).toBe('14000000');
    expect(base('ITO')).toBe('25000000');
    expect(base('HCN')).toBe('12000000');
  });

  // Kỳ Y+1: mọi phòng tính từ ghế đang giữ (`fromBaselineSeats`); dựng đủ DRAFT (2), SENT (2), CHANGES_REQUESTED (2) (VD-8).
  it('opens the cycle of the next year (Y+1) with all five departments from baseline seats (3 SENT, 1 DRAFT, 1 CHANGES_REQUESTED) and no cycle of Y+2', () => {
    expect(F.nextCycle.open).toBe(true);
    expect(F.nextYear.map((n) => [n.department, n.stage])).toEqual([
      ['ENG', 'SENT'],
      ['DES', 'SENT'],
      ['FIN', 'DRAFT'],
      ['ITO', 'SENT'],
      ['HCN', 'CHANGES_REQUESTED'],
    ]);
    expect(F).not.toHaveProperty('afterNextCycle');
    for (const entry of F.nextYear) {
      expect(entry.fromBaselineSeats).toBe(true);
      expect(entry).not.toHaveProperty('afterNext');
    }
  });

  it('builds HCN next year as CHANGES_REQUESTED from baseline seats (no head) and keeps current year ITO light GREEN', () => {
    expect(F.nextYear.find((n) => n.department === 'HCN')).toMatchObject({
      department: 'HCN',
      stage: 'CHANGES_REQUESTED',
      fromBaselineSeats: true,
    });
    expect(F.budgets.find((b) => b.department === 'ITO')?.light).toBe('GREEN');
  });

  it('opens the cycle of the next year with a deadline of the day of the seed, so the heads can send until the seed locks it', () => {
    expect(F.nextCycle.submissionOffsetDays).toBe(0);
  });

  it('makes DES and FIN tight on purpose: the base is counted from the day so that each Request gets the outcome it names (D-10, D-19)', () => {
    // DES uses the reserve (R17, R18) and blocks R20; FIN blocks R19. The light of each is a result of the figures, never a fixed light.
    for (const department of ['DES', 'FIN']) {
      const budget = F.budgets.find((b) => b.department === department)!;
      expect(budget.tight).toBe(true);
      expect(budget.light).toBeUndefined();
    }
  });

  it('keeps the budget file of each department with lines in the BM-10 file (same keys as the budgets)', () => {
    for (const b of F.budgets) expect(F.budgetLines[b.department]).toBeDefined();
  });
});
