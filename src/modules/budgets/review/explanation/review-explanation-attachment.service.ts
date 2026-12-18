import { Injectable } from '@nestjs/common';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import { BudgetAttachmentNotAttachableError } from '../../attachment/budget-attachment.errors';
import { BudgetAttachmentRepo } from '../../attachment/budget-attachment.repo';
import type { BudgetAttachmentRecord } from '../../attachment/budget-attachment.types';

@Injectable()
export class ReviewExplanationAttachmentService {
  constructor(private readonly attachments: BudgetAttachmentRepo) {}

  async replace(
    tx: DbTx,
    input: { lineId: string; employeeId: string; attachmentIds: readonly string[]; at: Date },
  ): Promise<BudgetAttachmentRecord[]> {
    const { lineId, employeeId, attachmentIds, at } = input;
    const previous = await this.attachments.activeOfReviewLines([lineId], tx);
    const ids = new Set(attachmentIds);
    const locked = await this.attachments.lockManyAsc(tx, [...new Set([...ids, ...previous.map((file) => file.id)])]);
    const requested = locked.filter((file) => ids.has(file.id) && canAttach(file, lineId, employeeId));
    const found = new Set(requested.map((file) => file.id));
    const invalid = attachmentIds.filter((id) => !found.has(id));
    if (invalid.length > 0) throw new BudgetAttachmentNotAttachableError(invalid);

    for (const file of previous) {
      if (!ids.has(file.id)) await this.attachments.markRemoved(tx, file.id, employeeId, at);
    }
    for (const file of requested) {
      if (file.status === 'UPLOADED') await this.attachments.attachToReviewLine(tx, file.id, lineId, at);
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
