import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { NotificationsApi } from '../../notifications/public/notifications.api';
import { BudgetFactsService } from '../budget/budget-facts.service';
import type { AdjustmentRequestRecord } from './budget-adjustment-request.repo';
import type { AdjustmentRecord } from './budget-adjustment.repo';

/**
 * Who hears of an adjustment of the budget in the year, in the transaction that made it: of a transfer, the spending approver and the heads of both Cost Centers
 * (budget-review-v2 R3). A request of a head is told to Finance when it is sent, and the head who sent it is told how Finance answered it (R2). The notices say ids, the year
 * and what was asked or done, never a figure; one for each person and event.
 */
@Injectable()
export class BudgetAdjustmentNotifierService {
  constructor(
    private readonly notifications: NotificationsApi,
    private readonly facts: BudgetFactsService,
  ) {}

  /** The spending approver who works, who decides nothing, and the head of each of the two Cost Centers are told of a transfer Finance made; one notice for each person. */
  async transferred(tx: DbTx, transfer: AdjustmentRecord, today: BusinessDate): Promise<void> {
    const costCenterIds = [transfer.fromCostCenterId, transfer.toCostCenterId].filter(
      (id): id is string => id !== null,
    );
    const departments = await this.facts.departmentsOf(costCenterIds, tx);
    const recipients = new Set<string | null>([await this.facts.usableSpendingApproverEmployeeId(tx)]);
    for (const costCenterId of costCenterIds) {
      const departmentId = departments.get(costCenterId);
      recipients.add(departmentId === undefined ? null : await this.facts.currentHeadOf(departmentId, today, tx));
    }
    for (const recipientEmployeeId of recipients) {
      if (recipientEmployeeId === null) continue;
      await this.notifications.notifyInApp(tx, {
        organizationId: transfer.organizationId,
        recipientEmployeeId,
        ...transferNoticeOf(transfer),
        subject: { type: 'BUDGET_ADJUSTMENT', id: transfer.id },
        eventKey: `budgetAdjustmentTransferred:${transfer.id}:${recipientEmployeeId}`,
      });
    }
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

function transferNoticeOf(
  transfer: AdjustmentRecord,
): Pick<Parameters<NotificationsApi['notifyInApp']>[1], 'code' | 'params'> {
  const common = { adjustmentId: transfer.id, year: transfer.year };
  if (transfer.kind === 'TO_SHARED_POOL' || transfer.kind === 'FROM_SHARED_POOL') {
    return {
      code: transfer.kind === 'TO_SHARED_POOL' ? 'BUDGET_ADJUSTMENT_TO_POOL' : 'BUDGET_ADJUSTMENT_FROM_POOL',
      params: { ...common, costCenterId: transfer.fromCostCenterId ?? transfer.toCostCenterId },
    };
  }
  return {
    code: 'BUDGET_ADJUSTMENT_TRANSFERRED',
    params: { ...common, fromCostCenterId: transfer.fromCostCenterId, toCostCenterId: transfer.toCostCenterId },
  };
}
