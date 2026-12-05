import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { NotificationsApi } from '../../notifications/public/notifications.api';
import type { BudgetFactsService } from '../budget/budget-facts.service';
import type { AdjustmentRecord } from './budget-adjustment.repo';
import { BudgetAdjustmentNotifierService } from './budget-adjustment-notifier.service';

describe('pool transfer notices', () => {
  it.each([
    ['TO_SHARED_POOL', 'BUDGET_ADJUSTMENT_TO_POOL'],
    ['FROM_SHARED_POOL', 'BUDGET_ADJUSTMENT_FROM_POOL'],
  ] as const)(
    '%s notifies the department head and spending approver with %s and no pool recipient',
    async (kind, code) => {
      type Notice = Parameters<NotificationsApi['notifyInApp']>[1];
      const notices: Notice[] = [];
      const service = new BudgetAdjustmentNotifierService(
        {
          notifyInApp: (_tx: DbTx, notice: Notice) => {
            notices.push(notice);
            return Promise.resolve(true);
          },
        } as unknown as NotificationsApi,
        {
          departmentsOf: () => Promise.resolve(new Map([['cc', 'dept']])),
          usableSpendingApproverEmployeeId: () => Promise.resolve('approver'),
          currentHeadOf: () => Promise.resolve('head'),
        } as unknown as BudgetFactsService,
      );
      await service.transferred(
        {} as DbTx,
        {
          id: 'adjustment',
          organizationId: 'org',
          year: 2027,
          kind,
          fromCostCenterId: kind === 'TO_SHARED_POOL' ? 'cc' : null,
          toCostCenterId: kind === 'FROM_SHARED_POOL' ? 'cc' : null,
        } as AdjustmentRecord,
        '2027-12-05',
      );
      expect(notices).toHaveLength(2);
      expect(notices.map((notice) => notice.recipientEmployeeId).sort()).toEqual(['approver', 'head']);
      for (const notice of notices)
        expect(notice).toMatchObject({ code, params: { adjustmentId: 'adjustment', year: 2027, costCenterId: 'cc' } });
      expect(notices.some((notice) => notice.code === 'BUDGET_ADJUSTMENT_TRANSFERRED')).toBe(false);
    },
  );
});
