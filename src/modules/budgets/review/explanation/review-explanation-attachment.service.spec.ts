import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import type { AuditApi } from '../../../audit/public/audit.api';
import { BudgetAttachmentNotAttachableError } from '../../attachment/budget-attachment.errors';
import type { BudgetAttachmentRepo } from '../../attachment/budget-attachment.repo';
import { ReviewExplanationAttachmentService } from './review-explanation-attachment.service';

it('#116 refuses to use an attachment already on a different review line', async () => {
  const actor = { employeeId: 'head' } as AuthenticatedPrincipal;
  const attachments = {
    activeOfReviewLines: jest.fn().mockResolvedValue([]),
    lockManyAsc: jest.fn().mockResolvedValue([
      {
        id: 'file',
        target: 'REVIEW_EXPLANATION',
        status: 'ATTACHED',
        reviewLineId: 'other-line',
        uploadedByEmployeeId: actor.employeeId,
      },
    ]),
    attachToReviewLine: jest.fn(),
    markRemoved: jest.fn(),
  };
  const audit = { record: jest.fn() };
  const service = new ReviewExplanationAttachmentService(
    attachments as unknown as BudgetAttachmentRepo,
    audit as unknown as AuditApi,
  );

  await expect(
    service.replace({} as DbTx, actor, {
      lineId: 'this-line',
      attachmentIds: ['file'],
      at: new Date('2026-12-01T00:00:00Z'),
    }),
  ).rejects.toBeInstanceOf(BudgetAttachmentNotAttachableError);
  expect(attachments.attachToReviewLine).not.toHaveBeenCalled();
  expect(attachments.markRemoved).not.toHaveBeenCalled();
  expect(audit.record).not.toHaveBeenCalled();
});
