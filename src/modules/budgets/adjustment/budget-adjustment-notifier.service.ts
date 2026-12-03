import { Injectable } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { NotificationsApi } from '../../notifications/public/notifications.api';
import { BudgetFactsService } from '../budget/budget-facts.service';
import type { AdjustmentRequestRecord } from './budget-adjustment-request.repo';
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

  /** Finance who works is told of a request a head sends; nobody is told when nobody holds the role. */
  async requestSubmitted(tx: DbTx, request: AdjustmentRequestRecord): Promise<void> {
    const finance = await this.facts.financeEmployeeId(tx);
    if (finance === null) return;
    await this.notifications.notifyInApp(tx, {
      organizationId: request.organizationId,
      recipientEmployeeId: finance,
      code: 'BUDGET_ADJUSTMENT_REQUEST_SUBMITTED',
      subject: { type: 'BUDGET_ADJUSTMENT_REQUEST', id: request.id },
      params: paramsOf(request),
      eventKey: `budgetAdjustmentRequestSubmitted:${request.id}`,
    });
  }

  /** The head who sent the request is told how Finance answered it. */
  async requestAnswered(tx: DbTx, request: AdjustmentRequestRecord): Promise<void> {
    await this.notifications.notifyInApp(tx, {
      organizationId: request.organizationId,
      recipientEmployeeId: request.requestedByEmployeeId,
      code: 'BUDGET_ADJUSTMENT_REQUEST_ANSWERED',
      subject: { type: 'BUDGET_ADJUSTMENT_REQUEST', id: request.id },
      params: {
        ...paramsOf(request),
        answer: request.state,
        ...(request.adjustmentId === null ? {} : { adjustmentId: request.adjustmentId }),
      },
      eventKey: `budgetAdjustmentRequestAnswered:${request.id}`,
    });
  }
}

const paramsOf = (request: AdjustmentRequestRecord) => ({
  adjustmentRequestId: request.id,
  costCenterId: request.costCenterId,
  year: request.year,
  direction: request.direction,
});
