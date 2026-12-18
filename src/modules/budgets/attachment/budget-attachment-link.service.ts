import { Inject, Injectable } from '@nestjs/common';
import { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import { OBJECT_STORAGE, type ObjectStoragePort } from '../../../infrastructure/object-storage/object-storage.port';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { AuditApi } from '../../audit/public/audit.api';
import { budgetAuditEvent, BudgetFactsService } from '../budget/budget-facts.service';
import { ProposalRepo } from '../budget/proposal.repo';
import { VersionRepo } from '../budget/version.repo';
import { BudgetAttachmentNotFoundError } from './budget-attachment.errors';
import {
  budgetRecordView,
  canReadAdjustmentRequestAttachment,
  DOWNLOAD_LINK_SECONDS,
  isCycleAttachmentTarget,
} from './budget-attachment.policy';
import { BudgetAttachmentRepo } from './budget-attachment.repo';
import type { BudgetAttachmentRecord } from './budget-attachment.types';

@Injectable()
export class BudgetAttachmentLinkService {
  constructor(
    private readonly runner: TransactionRunner,
    private readonly attachments: BudgetAttachmentRepo,
    private readonly facts: BudgetFactsService,
    private readonly proposals: ProposalRepo,
    private readonly versions: VersionRepo,
    private readonly audit: AuditApi,
    @Inject(OBJECT_STORAGE) private readonly storage: ObjectStoragePort,
  ) {}

  async issue(actor: AuthenticatedPrincipal, attachmentId: string): Promise<{ url: string; expiresAt: string }> {
    const record = await this.attachments.find(attachmentId);
    if (!record || !record.finalObjectKey) {
      throw new BudgetAttachmentNotFoundError();
    }

    await this.assertCanRead(actor, record);

    const expiresAtDate = new Date(Date.now() + DOWNLOAD_LINK_SECONDS * 1000);
    const expiresAt = expiresAtDate.toISOString();

    const url = await this.storage.createDownloadUrl({
      key: record.finalObjectKey,
      fileName: record.fileName,
      contentType: record.contentType,
      expiresInSeconds: DOWNLOAD_LINK_SECONDS,
    });

    await this.runner.run(async (tx) => {
      await this.audit.record(
        tx,
        budgetAuditEvent(
          actor,
          record.organizationId,
          'BUDGET_ATTACHMENT.LINK_ISSUED',
          'BUDGET_ATTACHMENT',
          record.id,
          { expiresAt },
        ),
      );
    });

    return { url, expiresAt };
  }

  private async assertCanRead(actor: AuthenticatedPrincipal, record: BudgetAttachmentRecord): Promise<void> {
    if (record.status === 'UPLOADED') {
      if (record.uploadedByEmployeeId !== actor.employeeId) {
        throw new BudgetAttachmentNotFoundError();
      }
      return;
    }

    if (record.status !== 'ATTACHED' && record.status !== 'REMOVED') {
      throw new BudgetAttachmentNotFoundError();
    }

    if (isCycleAttachmentTarget(record.target)) {
      if (!actor.roles.includes('FINANCE') && !(await this.facts.isSpendingApprover(actor.employeeId))) {
        throw new BudgetAttachmentNotFoundError();
      }
    } else if (record.target === 'PROPOSAL') {
      await this.assertProposalAccess(actor, record);
    } else if (record.target === 'ADJUSTMENT_REQUEST') {
      await this.assertAdjustmentRequestAccess(actor, record);
    } else if (record.target === 'REVIEW_EXPLANATION') {
      await this.assertReviewExplanationAccess(actor, record);
    } else {
      await this.assertVersionAccess(actor, record);
    }
  }

  private async assertAdjustmentRequestAccess(
    actor: AuthenticatedPrincipal,
    record: BudgetAttachmentRecord,
  ): Promise<void> {
    if (!record.adjustmentRequestId || record.status !== 'ATTACHED') {
      throw new BudgetAttachmentNotFoundError();
    }
    const requestCostCenterId = await this.attachments.findAdjustmentRequestCostCenterId(record.id);
    if (!requestCostCenterId) {
      throw new BudgetAttachmentNotFoundError();
    }
    const isFinance = actor.roles.includes('FINANCE');
    const headedCostCenterIds = isFinance
      ? []
      : await this.facts.headedCostCenters(actor.employeeId, await this.facts.today(new Date()));
    if (!canReadAdjustmentRequestAttachment({ isFinance, headedCostCenterIds, requestCostCenterId })) {
      throw new BudgetAttachmentNotFoundError();
    }
  }

  private async assertReviewExplanationAccess(
    actor: AuthenticatedPrincipal,
    record: BudgetAttachmentRecord,
  ): Promise<void> {
    if (record.status !== 'ATTACHED' || !record.reviewLineId) throw new BudgetAttachmentNotFoundError();
    if (actor.roles.includes('FINANCE') || (await this.facts.isSpendingApprover(actor.employeeId))) return;
    const owner = await this.attachments.findReviewLineCostCenterId(record.id);
    const headed = await this.facts.headedCostCenters(actor.employeeId, await this.facts.today(new Date()));
    if (!owner || !headed.includes(owner)) throw new BudgetAttachmentNotFoundError();
  }

  private async assertProposalAccess(actor: AuthenticatedPrincipal, record: BudgetAttachmentRecord): Promise<void> {
    if (!record.proposalId || record.status !== 'ATTACHED') {
      throw new BudgetAttachmentNotFoundError();
    }
    const proposal = await this.proposals.findById(record.proposalId);
    if (!proposal) {
      throw new BudgetAttachmentNotFoundError();
    }

    const today = await this.facts.today(new Date());
    const isFinance = actor.roles.includes('FINANCE');
    const isDecider = await this.facts.isSpendingApprover(actor.employeeId);
    const headedCostCenterIds = await this.facts.headedCostCenters(actor.employeeId, today);

    const view = budgetRecordView({
      isFinance,
      isDecider,
      headedCostCenterIds,
      recordCostCenterId: proposal.costCenterId,
      versionSentAt: undefined,
    });

    if (view === 'NONE') {
      throw new BudgetAttachmentNotFoundError();
    }
  }

  private async assertVersionAccess(actor: AuthenticatedPrincipal, record: BudgetAttachmentRecord): Promise<void> {
    if (!record.versionId) {
      throw new BudgetAttachmentNotFoundError();
    }
    const version = await this.versions.findById(record.versionId);
    if (!version) {
      throw new BudgetAttachmentNotFoundError();
    }

    const today = await this.facts.today(new Date());
    const isFinance = actor.roles.includes('FINANCE');
    const isDecider = await this.facts.isSpendingApprover(actor.employeeId);
    const headedCostCenterIds = await this.facts.headedCostCenters(actor.employeeId, today);

    const view = budgetRecordView({
      isFinance,
      isDecider,
      headedCostCenterIds,
      recordCostCenterId: version.costCenterId,
      versionSentAt: version.sentAt,
    });

    if (view === 'NONE') {
      throw new BudgetAttachmentNotFoundError();
    }

    if (view === 'AS_LAST_SENT') {
      if (!version.sentAt || !record.attachedAt) {
        throw new BudgetAttachmentNotFoundError();
      }
      if (record.attachedAt.getTime() > version.sentAt.getTime()) {
        throw new BudgetAttachmentNotFoundError();
      }
      if (record.removedAt && record.removedAt.getTime() <= version.sentAt.getTime()) {
        throw new BudgetAttachmentNotFoundError();
      }
    }
  }
}
