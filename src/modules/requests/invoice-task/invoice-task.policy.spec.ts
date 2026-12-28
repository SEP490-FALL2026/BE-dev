import {
  INVOICE_DUE_WORKING_DAYS,
  invoiceDueDate,
  invoicePeriodKeyOf,
  isOverdue,
  nextState,
} from './invoice-task.policy';

describe('invoice-task.policy', () => {
  describe('nextState', () => {
    it.each([
      [{ state: 'OPEN' as const, closedReason: null }, 'COVERED' as const, 'CLOSE_INVOICED'],
      [{ state: 'OPEN' as const, closedReason: null }, 'NOT_OWED' as const, 'CLOSE_ENDED'],
      [{ state: 'DONE' as const, closedReason: 'INVOICED' as const }, 'UNPAID' as const, 'REOPEN'],
      [{ state: 'DONE' as const, closedReason: 'ENDED' as const }, 'UNPAID' as const, 'KEEP'],
      [
        { subjectKind: 'SUBSCRIPTION' as const, state: 'DONE' as const, closedReason: 'ENDED' as const },
        'UNPAID' as const,
        'KEEP',
      ],
      [
        { subjectKind: 'LICENSE_LOT' as const, state: 'DONE' as const, closedReason: 'ENDED' as const },
        'UNPAID' as const,
        'REOPEN',
      ],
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

  describe('invoiceDueDate (QĐ-129e, F-7)', () => {
    it('returns the 5th working day from paymentDate skipping weekends and non-working dates', () => {
      expect(INVOICE_DUE_WORKING_DAYS).toBe(5);
      expect(invoiceDueDate('2026-12-07', new Set())).toBe('2026-12-11');
      expect(invoiceDueDate('2026-12-07', new Set(['2026-12-09']))).toBe('2026-12-14');
    });
  });

  describe('invoicePeriodKeyOf (N-2)', () => {
    it.each([
      [
        { kind: 'SUBSCRIPTION' as const, subjectId: 'sub-1', paymentDate: '2026-01-05' as const },
        'SUBSCRIPTION:sub-1:2026-01-05',
      ],
      [
        { kind: 'REQUEST' as const, subjectId: 'req-9', paymentDate: '2026-09-01' as const },
        'REQUEST:req-9:2026-09-01',
      ],
      [
        { kind: 'LICENSE_LOT' as const, subjectId: 'lot-2', paymentDate: '2027-12-31' as const },
        'LICENSE_LOT:lot-2:2027-12-31',
      ],
    ])('formats %j as %s preserving zero-padded month/day and year', (key, expected) => {
      expect(invoicePeriodKeyOf(key)).toBe(expected);
    });
  });
});
