import { Injectable } from '@nestjs/common';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import { AuditApi } from '../../../audit/public/audit.api';
import { BudgetAttachmentNotAttachableError } from '../../attachment/budget-attachment.errors';
import { BudgetAttachmentRepo } from '../../attachment/budget-attachment.repo';
import type { BudgetAttachmentRecord } from '../../attachment/budget-attachment.types';
import { budgetAuditEvent } from '../../budget/budget-facts.service';

@Injectable()
export class ReviewExplanationAttachmentService {
  constructor(
    private readonly attachments: BudgetAttachmentRepo,
    private readonly audit: AuditApi,
  ) {}

  async replace(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    input: { lineId: string; attachmentIds: readonly string[]; at: Date },
  ): Promise<BudgetAttachmentRecord[]> {
    const { lineId, attachmentIds, at } = input;
    const previous = await this.attachments.activeOfReviewLines([lineId], tx);
    const ids = new Set(attachmentIds);
    const locked = await this.attachments.lockManyAsc(tx, [...new Set([...ids, ...previous.map((file) => file.id)])]);
    const requested = locked.filter((file) => ids.has(file.id) && canAttach(file, lineId, actor.employeeId));
    const found = new Set(requested.map((file) => file.id));
    const invalid = attachmentIds.filter((id) => !found.has(id));
    if (invalid.length > 0) throw new BudgetAttachmentNotAttachableError(invalid);

    for (const file of previous) {
      if (ids.has(file.id)) continue;
      await this.attachments.markRemoved(tx, file.id, actor.employeeId, at);
      await this.audit.record(
        tx,
        budgetAuditEvent(actor, file.organizationId, 'BUDGET_ATTACHMENT.REMOVED', 'BUDGET_ATTACHMENT', file.id, {
          target: file.target,
          reviewLineId: lineId,
        }),
      );
    }
    for (const file of requested) {
      if (file.status !== 'UPLOADED') continue;
      await this.attachments.attachToReviewLine(tx, file.id, lineId, at);
      await this.audit.record(
        tx,
        budgetAuditEvent(actor, file.organizationId, 'BUDGET_ATTACHMENT.ATTACHED', 'BUDGET_ATTACHMENT', file.id, {
          target: file.target,
          reviewLineId: lineId,
        }),
      );
    }
    return this.attachments.activeOfReviewLines([lineId], tx);
  }
}

function canAttach(file: BudgetAttachmentRecord, lineId: string, employeeId: string): boolean {
  if (file.target !== 'REVIEW_EXPLANATION') return false;
  return (
    (file.status === 'ATTACHED' && file.reviewLineId === lineId) ||
    (file.status === 'UPLOADED' && file.uploadedByEmployeeId === employeeId)
  );
}
