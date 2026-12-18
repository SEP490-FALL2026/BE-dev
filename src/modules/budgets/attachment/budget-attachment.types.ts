export type BudgetAttachmentTarget =
  'PROPOSAL' | 'VERSION' | 'ADJUSTMENT_REQUEST' | 'CYCLE' | 'CYCLE_FORM' | 'REVIEW_EXPLANATION';

export type BudgetAttachmentStatus =
  'AWAITING_UPLOAD' | 'UPLOADED' | 'ATTACHED' | 'REMOVED' | 'QUARANTINED' | 'EXPIRED' | 'DISCARDED';

export interface BudgetAttachmentRecord {
  id: string;
  organizationId: string;
  target: BudgetAttachmentTarget;
  status: BudgetAttachmentStatus;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  objectKey: string;
  finalObjectKey: string | null;
  uploadedByEmployeeId: string;
  proposalId: string | null;
  versionId: string | null;
  adjustmentRequestId: string | null;
  cycleId: string | null;
  reviewLineId: string | null;
  attachedAt: Date | null;
  removedAt: Date | null;
  removedByEmployeeId: string | null;
  createdAt: Date;
}
