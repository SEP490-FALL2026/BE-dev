import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { AuditApi } from '../../audit/public/audit.api';
import { AdjustmentRequestAttachmentBinder } from './adjustment-request-attachment-binder.service';
import { BudgetAttachmentNotAttachableError } from './budget-attachment.errors';
import type { BudgetAttachmentRepo } from './budget-attachment.repo';
import type { BudgetAttachmentRecord } from './budget-attachment.types';

const actor = { employeeId: 'emp-1', appUserId: 'user-1', roles: ['MANAGER'] } as unknown as AuthenticatedPrincipal;

const record = (overrides: Partial<BudgetAttachmentRecord> = {}): BudgetAttachmentRecord => ({
  id: 'att-1',
  organizationId: 'org-1',
  target: 'ADJUSTMENT_REQUEST',
  status: 'UPLOADED',
  fileName: 'BM-10.xlsx',
  contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  sizeBytes: 2048,
  objectKey: 'pending/1',
  finalObjectKey: 'final/1',
  uploadedByEmployeeId: 'emp-1',
  proposalId: null,
  versionId: null,
  adjustmentRequestId: null,
  cycleId: null,
  reviewLineId: null,
  attachedAt: null,
  removedAt: null,
  removedByEmployeeId: null,
  createdAt: new Date(),
  ...overrides,
});

describe('AdjustmentRequestAttachmentBinder (SPEC §4.6, §4.11)', () => {
  it('locks attachments in ascending id order, marks them attached, and audits', async () => {
    const attachments = {
      lockManyAsc: jest.fn().mockResolvedValue([record({ id: 'att-1' }), record({ id: 'att-2' })]),
      markAttachedAdjustmentRequest: jest.fn().mockResolvedValue(undefined),
    };
    const audit = { record: jest.fn().mockResolvedValue(undefined) };
    const binder = new AdjustmentRequestAttachmentBinder(
      attachments as unknown as BudgetAttachmentRepo,
      audit as unknown as AuditApi,
    );

    await binder.bind({} as DbTx, actor, 'req-1', ['att-2', 'att-1']);

    expect(attachments.lockManyAsc).toHaveBeenCalledWith(expect.anything(), ['att-2', 'att-1']);
    expect(attachments.markAttachedAdjustmentRequest).toHaveBeenCalledTimes(2);
    expect(attachments.markAttachedAdjustmentRequest).toHaveBeenCalledWith(
      expect.anything(),
      'att-1',
      'req-1',
      expect.any(Date),
    );
    expect(audit.record).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        action: 'BUDGET_ATTACHMENT.ATTACHED',
        after: { target: 'ADJUSTMENT_REQUEST', adjustmentRequestId: 'req-1' },
      }),
    );
  });

  it('refuses wrong target, wrong status, wrong uploader, or missing attachment without writing', async () => {
    const attachments = {
      lockManyAsc: jest
        .fn()
        .mockResolvedValue([
          record({ id: 'att-prop', target: 'PROPOSAL' }),
          record({ id: 'att-attached', status: 'ATTACHED' }),
          record({ id: 'att-other', uploadedByEmployeeId: 'emp-2' }),
        ]),
      markAttachedAdjustmentRequest: jest.fn(),
    };
    const audit = { record: jest.fn() };
    const binder = new AdjustmentRequestAttachmentBinder(
      attachments as unknown as BudgetAttachmentRepo,
      audit as unknown as AuditApi,
    );

    await expect(
      binder.bind({} as DbTx, actor, 'req-1', ['att-prop', 'att-attached', 'att-other', 'att-missing']),
    ).rejects.toMatchObject({
      attachmentIds: ['att-prop', 'att-attached', 'att-other', 'att-missing'],
    });
    await expect(binder.bind({} as DbTx, actor, 'req-1', ['att-missing'])).rejects.toBeInstanceOf(
      BudgetAttachmentNotAttachableError,
    );
    expect(attachments.markAttachedAdjustmentRequest).not.toHaveBeenCalled();
  });
});
