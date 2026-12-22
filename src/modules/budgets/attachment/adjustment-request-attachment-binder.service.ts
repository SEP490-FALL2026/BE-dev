import { Injectable } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { AuditApi } from '../../audit/public/audit.api';
import { budgetAuditEvent } from '../budget/budget-facts.service';
import { BudgetAttachmentNotAttachableError } from './budget-attachment.errors';
import { BudgetAttachmentRepo } from './budget-attachment.repo';

/** Binds uploaded ADJUSTMENT_REQUEST files to a new ASK transfer request under tier-11b row locks (SPEC §4.6, §4.11). */
@Injectable()
export class AdjustmentRequestAttachmentBinder {
  constructor(
    private readonly attachments: BudgetAttachmentRepo,
    private readonly audit: AuditApi,
  ) {}

  async bind(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    adjustmentRequestId: string,
    attachmentIds: readonly string[],
  ): Promise<void> {
    if (attachmentIds.length === 0) return;

    const locked = await this.attachments.lockManyAsc(tx, [...attachmentIds]);
    const byId = new Map(locked.map((a) => [a.id, a]));

    const invalidIds: string[] = [];
    for (const id of attachmentIds) {
      const record = byId.get(id);
      const isValid =
        record &&
        record.target === 'ADJUSTMENT_REQUEST' &&
        record.status === 'UPLOADED' &&
        record.uploadedByEmployeeId === actor.employeeId;

      if (!isValid) {
        invalidIds.push(id);
      }
    }

    if (invalidIds.length > 0) {
      throw new BudgetAttachmentNotAttachableError(invalidIds);
    }

    const attachedAt = new Date();
    for (const id of attachmentIds) {
      const record = byId.get(id)!;
      await this.attachments.markAttachedAdjustmentRequest(tx, id, adjustmentRequestId, attachedAt);
      await this.audit.record(
        tx,
        budgetAuditEvent(actor, record.organizationId, 'BUDGET_ATTACHMENT.ATTACHED', 'BUDGET_ATTACHMENT', id, {
          target: 'ADJUSTMENT_REQUEST',
          adjustmentRequestId,
        }),
      );
    }
  }
}
