import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { CycleRepo } from '../cycle/cycle.repo';
import type { SeatMonthService } from '../seat-month/seat-month.service';
import { LocalDemoBudgetCycleApi } from './local-demo-budget-cycle.api';

describe('LocalDemoBudgetCycleApi', () => {
  const tx = {} as DbTx;
  const orgId = 'org-1';

  it('locks the cycle row, updates submissionDeadline, and returns the cycle id with the previous deadline', async () => {
    const lockByYear = jest.fn().mockResolvedValue({
      id: 'cycle-2026',
      organizationId: orgId,
      year: 2026,
      submissionDeadline: '2026-12-01',
    });
    const update = jest.fn().mockResolvedValue(undefined);
    const api = new LocalDemoBudgetCycleApi({ lockByYear, update } as unknown as CycleRepo, {} as SeatMonthService);

    const moved = await api.setSubmissionDeadline(tx, orgId, 2026, '2026-11-30');

    expect(moved).toEqual({ id: 'cycle-2026', previous: '2026-12-01' });
    expect(lockByYear).toHaveBeenCalledWith(tx, orgId, 2026, 'UPDATE');
    expect(update).toHaveBeenCalledWith(tx, 'cycle-2026', {
      submissionDeadline: '2026-11-30',
    });
  });

  it('returns null without writing when the cycle does not exist', async () => {
    const lockByYear = jest.fn().mockResolvedValue(null);
    const update = jest.fn();
    const api = new LocalDemoBudgetCycleApi({ lockByYear, update } as unknown as CycleRepo, {} as SeatMonthService);

    const moved = await api.setSubmissionDeadline(tx, orgId, 2026, '2026-11-30');

    expect(moved).toBeNull();
    expect(update).not.toHaveBeenCalled();
  });

  it('charges each closed month through the seat-month service and returns the number of charge rows', async () => {
    const chargeMonth = jest.fn().mockResolvedValueOnce({ rows: 3 }).mockResolvedValueOnce({ rows: 8 });
    const api = new LocalDemoBudgetCycleApi({} as CycleRepo, { chargeMonth } as unknown as SeatMonthService);

    expect(await api.chargeClosedSeatMonths(2026, 0)).toBe(0);
    expect(chargeMonth).not.toHaveBeenCalled();
    expect(await api.chargeClosedSeatMonths(2026, 2)).toBe(11);
    expect(chargeMonth.mock.calls).toEqual([['2026-01-01'], ['2026-02-01']]);
  });
});
