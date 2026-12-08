import { Injectable } from '@nestjs/common';
import { TransactionRunner, type DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { AuditApi } from '../../audit/public/audit.api';
import { budgetAuditEvent } from '../budget/budget-facts.service';
import type { AdjustmentWire, CreateAdjustmentBodyDto } from './budget-adjustment.dto';
import { BudgetAdjustmentApplyService } from './budget-adjustment-apply.service';
import { BudgetAdjustmentNotifierService } from './budget-adjustment-notifier.service';
import { BudgetAdjustmentQueryService } from './budget-adjustment-query.service';
import { BudgetAdjustmentRequestLinkService } from './budget-adjustment-request-link.service';
import { BudgetAdjustmentRepo, type AdjustmentRecord } from './budget-adjustment.repo';
import type { AdjustmentShape } from './budget-adjustment.types';
import { BudgetTransferConfirmationService, type LockedTransfer } from './budget-transfer-confirmation.service';

/** The code that confirmed a transfer, as the audit trail keeps it. */
interface Confirmed {
  challengeId: string;
  verifiedEmail: string;
}

/**
 * Finance makes a transfer between two Cost Centers at once, any day, with the reason and the code of the mail (budget-review-v2 R3): it is approved as it is made, and the
 * spending approver, who decides nothing any more, is told with the head of each Cost Center. It may answer the request of a head (R2).
 */
@Injectable()
export class BudgetAdjustmentCreateService {
  constructor(
    private readonly runner: TransactionRunner,
    private readonly transfers: BudgetTransferConfirmationService,
    private readonly repo: BudgetAdjustmentRepo,
    private readonly applier: BudgetAdjustmentApplyService,
    private readonly links: BudgetAdjustmentRequestLinkService,
    private readonly notifier: BudgetAdjustmentNotifierService,
    private readonly queries: BudgetAdjustmentQueryService,
    private readonly audit: AuditApi,
  ) {}

  /**
   * In one transaction: the locks (cycle, years, request), the code, every condition again on the figures of today, the transfer and what it does to the budget. A wrong code
   * commits its attempt and nothing else; any refusal after an accepted code rolls it back, so the code is not used up.
   *
   * Throws what `BudgetTransferConfirmationService.shapeOf`, `lock` and `require` throw, ConfirmationRefusedError and every refusal of `BudgetAdjustmentApplyService.apply`.
   */
  async create(actor: AuthenticatedPrincipal, body: CreateAdjustmentBodyDto): Promise<AdjustmentWire> {
    const shape = await this.transfers.shapeOf(actor, body);
    const pendingSettle: { challengeId?: string; settleToken?: string } = {};
    let committed = false;
    try {
      const outcome = await this.runner.run(async (tx) => {
        const locked = await this.transfers.lock(tx, body, shape);
        const verified = await this.transfers.verify(tx, actor, locked.organizationId, body, shape);
        if (verified.kind === 'WRONG') return verified;
        pendingSettle.challengeId = verified.challengeId;
        pendingSettle.settleToken = verified.settleToken;
        await this.transfers.require(tx, locked, shape);

        return { kind: 'MADE' as const, record: await this.make(tx, actor, locked, { ...body, ...shape }, verified) };
      });
      committed = outcome.kind !== 'WRONG';
      if (outcome.kind === 'WRONG') throw this.transfers.refusalOf(outcome);

      return (await this.queries.wires([outcome.record]))[0];
    } finally {
      if (pendingSettle.challengeId && pendingSettle.settleToken) {
        await this.transfers.settle(pendingSettle.challengeId, pendingSettle.settleToken, committed);
      }
    }
  }

  /**
   * Written pending and approved in the same transaction: what it does to the budget is worked out while it counts for nothing yet, and the version it may make for the Cost
   * Center that receives is written with the approval, which the database only takes together (a decided adjustment never changes).
   */
  private async make(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    locked: LockedTransfer,
    transfer: AdjustmentShape & { year: number; reason: string },
    confirmed: Confirmed,
  ): Promise<AdjustmentRecord> {
    const now = new Date();
    const pending = await this.repo.insert(tx, {
      organizationId: locked.organizationId,
      year: transfer.year,
      kind: transfer.kind,
      amountMinor: transfer.amountMinor,
      fromCostCenterId: transfer.fromCostCenterId,
      toCostCenterId: transfer.toCostCenterId,
      transferReason: transfer.transferReason,
      currency: locked.cycle.currency,
      reason: transfer.reason,
      createdByEmployeeId: actor.employeeId,
      createdAt: now,
    });
    const baseWatch = await this.applier.watchSourceBase(tx, pending);
    const createdVersionId = await this.applier.apply(tx, actor, locked.cycle, pending, locked.today, now);
    await this.repo.decide(tx, pending.id, {
      state: 'APPROVED',
      decidedByEmployeeId: actor.employeeId,
      decidedAt: now,
      decisionReason: null,
      createdVersionId,
    });
    await this.applier.settleSourceBase(tx, baseWatch, now);
    const record = (await this.repo.findById(pending.id, tx)) as AdjustmentRecord;
    if (locked.request !== null) await this.links.answeredBy(tx, actor, locked.request, record);
    const made = { ...record, adjustmentRequestId: locked.request?.id ?? null };
    await this.record(tx, actor, made, confirmed);
    await this.notifier.transferred(tx, made, locked.today);

    return made;
  }

  private record(tx: DbTx, actor: AuthenticatedPrincipal, made: AdjustmentRecord, confirmed: Confirmed): Promise<void> {
    return this.audit.record(
      tx,
      budgetAuditEvent(actor, made.organizationId, 'BUDGET_ADJUSTMENT.TRANSFERRED', 'BUDGET_ADJUSTMENT', made.id, {
        ...auditOf(made),
        adjustmentRequestId: made.adjustmentRequestId,
        challengeId: confirmed.challengeId,
        verifiedEmail: confirmed.verifiedEmail,
      }),
    );
  }
}

/** What the audit trail keeps of an adjustment. */
function auditOf(record: AdjustmentRecord): Record<string, string | number | null> {
  return {
    year: record.year,
    kind: record.kind,
    state: record.state,
    fromCostCenterId: record.fromCostCenterId,
    toCostCenterId: record.toCostCenterId,
    amountMinor: record.amountMinor.toString(),
    currency: record.currency,
    transferReason: record.transferReason,
    createdVersionId: record.createdVersionId,
  };
}
