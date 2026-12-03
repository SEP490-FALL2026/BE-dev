import { Injectable } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { NotificationsApi } from '../../notifications/public/notifications.api';
import { BudgetFactsService } from '../budget/budget-facts.service';
import type { AdjustmentRecord } from './budget-adjustment.repo';

/**
 * Who hears of an adjustment of the budget in the year, in the transaction that made it (`QĐ-111ag`): the spending approver is told when Finance makes it. The notices say the
 * adjustment, the year and the kind, never a figure; one for each person and adjustment.
 */
@Injectable()
export class BudgetAdjustmentNotifierService {
  constructor(
    private readonly notifications: NotificationsApi,
    private readonly facts: BudgetFactsService,
  ) {}

  /** The spending approver who works is asked to decide; nobody is told when nobody holds the role (the adjustment waits for one). */
  async requested(tx: DbTx, adjustment: AdjustmentRecord): Promise<void> {
    const approver = await this.facts.usableSpendingApproverEmployeeId(tx);
    if (approver === null) return;
    await this.notifications.notifyInApp(tx, {
      organizationId: adjustment.organizationId,
      recipientEmployeeId: approver,
      code: 'BUDGET_ADJUSTMENT_REQUESTED',
      subject: { type: 'BUDGET_ADJUSTMENT', id: adjustment.id },
      params: { adjustmentId: adjustment.id, year: adjustment.year, kind: adjustment.kind },
      eventKey: `budgetAdjustmentRequested:${adjustment.id}`,
    });
  }
}
