import { invoiceTaskDueDate, isOverdue, nextState } from './invoice-task.policy';

describe('invoice-task.policy', () => {
  describe('nextState', () => {
    it.each([
      [{ state: 'OPEN' as const, closedReason: null }, 'COVERED' as const, 'CLOSE_INVOICED'],
      [{ state: 'OPEN' as const, closedReason: null }, 'NOT_OWED' as const, 'CLOSE_ENDED'],
      [{ state: 'DONE' as const, closedReason: 'INVOICED' as const }, 'UNPAID' as const, 'REOPEN'],
      [{ state: 'DONE' as const, closedReason: 'ENDED' as const }, 'UNPAID' as const, 'KEEP'],
      [{ state: 'OPEN' as const, closedReason: null }, 'UNPAID' as const, 'KEEP'],
      [{ state: 'DONE' as const, closedReason: 'INVOICED' as const }, 'COVERED' as const, 'KEEP'],
      [{ state: 'DONE' as const, closedReason: 'INVOICED' as const }, 'NOT_OWED' as const, 'KEEP'],
    ])('maps (%j, %s) -> %s', (task, periodState, expected) => {
      expect(nextState(task, periodState)).toBe(expected);
    });
  });

  describe('isOverdue', () => {
    it('returns false on dueOn and before dueOn, true on the day after dueOn', () => {
      expect(isOverdue('2026-12-08', '2026-12-07')).toBe(false);
      expect(isOverdue('2026-12-08', '2026-12-08')).toBe(false);
      expect(isOverdue('2026-12-08', '2026-12-09')).toBe(true);
    });
  });

  describe('invoiceTaskDueDate', () => {
    it('returns the 5th working day from paymentDate skipping weekends and non-working dates', () => {
      // 2026-12-07 is Mon: Mon(1), Tue(2), Wed(3), Thu(4), Fri(5) -> 2026-12-11
      expect(invoiceTaskDueDate('2026-12-07', new Set())).toBe('2026-12-11');
      // With Wed 2026-12-09 as holiday -> Mon(1), Tue(2), Thu(3), Fri(4), next Mon(5) = 2026-12-14
      expect(invoiceTaskDueDate('2026-12-07', new Set(['2026-12-09']))).toBe('2026-12-14');
    });
  });
});
