import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { AuditApi } from '../../audit/public/audit.api';
import { budgetAuditEvent } from '../budget/budget-facts.service';
import type { CycleRecord } from '../cycle/cycle.repo';
import { BudgetAdjustmentLockService } from './budget-adjustment-lock.service';
import { BudgetAdjustmentNotifierService } from './budget-adjustment-notifier.service';
import { requestMismatchOf } from './budget-adjustment.policy';
import {
  BudgetAdjustmentRequestMismatchError,
  BudgetAdjustmentRequestNotFoundError,
  BudgetAdjustmentRequestNotOpenError,
} from './budget-adjustment.errors';
import type { AdjustmentRecord } from './budget-adjustment.repo';
import { BudgetAdjustmentRequestRepo, type AdjustmentRequestRecord } from './budget-adjustment-request.repo';
import type { AdjustmentShape } from './budget-adjustment.types';

/**
 * The locks of an adjustment Finance makes and, when it is made from the request of a head (budget-lite H3), that request: locked after the cycle and the years, in the order
 * of the module, found SUBMITTED and matching, and answered by the adjustment in the same transaction.
 */
@Injectable()
export class BudgetAdjustmentRequestLinkService {
  constructor(
    private readonly locks: BudgetAdjustmentLockService,
    private readonly requests: BudgetAdjustmentRequestRepo,
    private readonly notifier: BudgetAdjustmentNotifierService,
    private readonly audit: AuditApi,
  ) {}

  /**
   * Throws what `BudgetAdjustmentLockService.lock` throws and, for an adjustment made from a request, BudgetAdjustmentRequestNotFoundError,
   * BudgetAdjustmentRequestNotOpenError and BudgetAdjustmentRequestMismatchError.
   */
  async lock(
    tx: DbTx,
    input: { organizationId: string; year: number; shape: AdjustmentShape; requestId: string | undefined },
    today: BusinessDate,
  ): Promise<{ cycle: CycleRecord; request: AdjustmentRequestRecord | null }> {
    const { organizationId, year, shape, requestId } = input;
    const cycle = await this.locks.lock(
      tx,
      organizationId,
      year,
      [shape.fromCostCenterId, shape.toCostCenterId],
      today,
    );
    if (requestId === undefined) return { cycle, request: null };
    const request = await this.requests.lockById(tx, requestId);
    if (!request) throw new BudgetAdjustmentRequestNotFoundError();
    if (request.state !== 'SUBMITTED') throw new BudgetAdjustmentRequestNotOpenError(request.state);
    const field = requestMismatchOf(request, { year, ...shape });
    if (field !== null) throw new BudgetAdjustmentRequestMismatchError(field);

    return { cycle, request };
  }

  /** Marks the request answered by the adjustment made from it, tells the head who sent it and records it. */
  async answeredBy(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    request: AdjustmentRequestRecord,
    adjustment: AdjustmentRecord,
  ): Promise<void> {
    const answered = await this.requests.answer(
      tx,
      request.id,
      { state: 'ADJUSTMENT_CREATED', adjustmentId: adjustment.id },
      { employeeId: actor.employeeId, at: new Date() },
    );
    await this.notifier.requestAnswered(tx, answered);
    await this.audit.record(
      tx,
      budgetAuditEvent(
        actor,
        answered.organizationId,
        'BUDGET_ADJUSTMENT_REQUEST.ADJUSTMENT_CREATED',
        'BUDGET_ADJUSTMENT_REQUEST',
        answered.id,
        { adjustmentId: adjustment.id, amountMinor: adjustment.amountMinor.toString() },
      ),
    );
  }
}
