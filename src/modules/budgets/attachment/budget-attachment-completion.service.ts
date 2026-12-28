import { Inject, Injectable } from '@nestjs/common';
import { TransactionRunner, type DbTx } from '../../../infrastructure/database/transaction-runner';
import { OBJECT_STORAGE, type ObjectStoragePort } from '../../../infrastructure/object-storage/object-storage.port';
import { matchesFormat } from '../../../infrastructure/object-storage/file-signature';
import { UploadInspection } from '../../../infrastructure/object-storage/upload-inspection';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { AuditApi } from '../../audit/public/audit.api';
import { VersionFormRepo } from '../budget-forms/version-form.repo';
import { budgetAuditEvent, BudgetFactsService } from '../budget/budget-facts.service';
import { CycleRepo } from '../cycle/cycle.repo';
import { VersionAccessService } from '../version/version-access.service';
import { VersionHistoryService } from '../version/version-history.service';
import type { BudgetAttachmentWire } from './budget-attachment.dto';
import {
  BudgetAttachmentForbiddenRoleError,
  BudgetAttachmentLimitReachedError,
  BudgetAttachmentNotAwaitingUploadError,
  BudgetAttachmentNotFoundError,
  BudgetAttachmentUploadExpiredError,
  BudgetAttachmentUploadMismatchError,
  BudgetAttachmentUploadPendingError,
} from './budget-attachment.errors';
import { toBudgetAttachmentWire } from './budget-attachment.mapper';
import {
  assertCycleAttachmentWritable,
  extensionOf,
  FINAL_SCOPE,
  formatForContentType,
  isCycleAttachmentTarget,
  type CycleAttachmentTarget,
  MAX_RECORD_ATTACHMENTS,
  UPLOAD_ABANDONED_AFTER_MS,
} from './budget-attachment.policy';
import { BudgetAttachmentRepo } from './budget-attachment.repo';
import type { BudgetAttachmentRecord } from './budget-attachment.types';

@Injectable()
export class BudgetAttachmentCompletionService {
  @Inject(VersionFormRepo)
  private readonly versionForms!: VersionFormRepo;
  @Inject(CycleRepo)
  private readonly cycles!: CycleRepo;

  constructor(
    private readonly runner: TransactionRunner,
    private readonly attachments: BudgetAttachmentRepo,
    private readonly access: VersionAccessService,
    private readonly history: VersionHistoryService,
    private readonly inspection: UploadInspection,
    private readonly audit: AuditApi,
    private readonly facts: BudgetFactsService,
    @Inject(OBJECT_STORAGE) private readonly storage: ObjectStoragePort,
  ) {}

  /**
   * Looks at what the storage holds for the file: if it is what was declared, those bytes are copied to the key the file
   * is kept under and the file is kept (a proposal file waits for its head, a version file is attached); if not, the
   * object is deleted and the file is quarantined. An object that has not arrived is not a refusal: the file keeps
   * waiting. Same order as `DocumentService.complete`: the database first under the row lock, the upload last.
   */
  async complete(actor: AuthenticatedPrincipal, attachmentId: string): Promise<BudgetAttachmentWire> {
    const record = await this.attachments.find(attachmentId);
    if (!record || record.uploadedByEmployeeId !== actor.employeeId) {
      throw new BudgetAttachmentNotFoundError();
    }

    await this.assertTargetRole(actor, record);
    if (record.status !== 'AWAITING_UPLOAD') {
      throw new BudgetAttachmentNotAwaitingUploadError();
    }
    const target = record.target;
    if (isCycleAttachmentTarget(target)) {
      await this.runner.run((tx) => this.lockWritableCycle(tx, record.cycleId, target));
    }
    if (Date.now() - record.createdAt.getTime() >= UPLOAD_ABANDONED_AFTER_MS) {
      // Given up by this call, or changed first by a simultaneous one: then the row as it is now answers.
      if (await this.expireUpload(actor, record)) throw new BudgetAttachmentUploadExpiredError();
      throw await this.answerFromRow(actor, record.id);
    }

    const result = await this.inspect(record);
    if (result.outcome === 'MISSING') {
      // Never came, or kept (or given up) by a simultaneous call that deletes it only after its commit.
      throw await this.answerFromRow(actor, record.id);
    }
    if (result.outcome === 'MISMATCH') {
      // The inspection already deleted the object; the row says so, unless a simultaneous call changed it first.
      if (await this.quarantine(actor, record)) throw new BudgetAttachmentUploadMismatchError();
      throw await this.answerFromRow(actor, record.id);
    }

    const finalObjectKey = result.finalObjectKey;
    // The database first, the upload last: a commit that fails takes its own copy back and keeps the upload.
    await this.commitCompletion(actor, record, finalObjectKey).catch(async (error: unknown) => {
      await this.withdrawCopy(record.id, finalObjectKey);
      throw error;
    });
    // Known committed: the upload is no more use; a failed delete leaves it to the bucket's lifecycle rule.
    await this.deleteQuietly(record.objectKey);

    const updated = await this.attachments.find(record.id);
    const people = await this.facts.people([actor.employeeId]);
    const uploader = people.get(actor.employeeId) ?? null;

    return toBudgetAttachmentWire(updated ?? record, uploader);
  }

  /** Who may complete the file: Finance a version's, a head (or one to come) a proposal's, and they still answer for a unit (as at the declaration). */
  private async assertTargetRole(actor: AuthenticatedPrincipal, record: BudgetAttachmentRecord): Promise<void> {
    if ((record.target === 'VERSION' || isCycleAttachmentTarget(record.target)) && !actor.roles.includes('FINANCE')) {
      throw new BudgetAttachmentForbiddenRoleError();
    }
    // A file of a proposal is a head's: the grant counts, because the head of a department that starts next year holds it before the role is effective (`QĐ-106k`); the declaration judged the units.
    if (record.target === 'PROPOSAL' && !actor.directRoles.includes('MANAGER')) {
      throw new BudgetAttachmentForbiddenRoleError();
    }
    // The same question as the declaration asked: a person who no longer answers for a unit completes nothing for a proposal.
    if (record.target === 'PROPOSAL') {
      await this.facts.requireHeadOrFutureHeadOfAnyUnit(actor.employeeId, await this.facts.today(new Date()));
    }
    if (record.target === 'ADJUSTMENT_REQUEST' || record.target === 'REVIEW_EXPLANATION') {
      if (!actor.roles.includes('MANAGER')) {
        throw new BudgetAttachmentForbiddenRoleError();
      }
      await this.facts.requireHeadOfAnyUnit(actor.employeeId, await this.facts.today(new Date()));
    }
  }

  private async lockWritableCycle(tx: DbTx, cycleId: string | null, target: CycleAttachmentTarget) {
    const cycle = cycleId ? await this.cycles.lockById(tx, cycleId) : null;
    if (!cycle) throw new BudgetAttachmentNotFoundError();
    assertCycleAttachmentWritable(cycle, await this.facts.today(new Date(), tx), target);
    return cycle;
  }

  private async completeCycleFile(
    actor: AuthenticatedPrincipal,
    record: BudgetAttachmentRecord,
    finalObjectKey: string,
    target: CycleAttachmentTarget,
  ) {
    await this.runner.run(async (tx) => {
      const cycle = await this.lockWritableCycle(tx, record.cycleId, target);
      const locked = await this.attachments.lock(tx, record.id);
      if (locked?.cycleId !== cycle.id) throw new BudgetAttachmentNotFoundError();
      if (locked.status !== 'AWAITING_UPLOAD') throw new BudgetAttachmentNotAwaitingUploadError();
      const extension = extensionOf(locked.fileName);
      if (target === 'CYCLE' && (await this.attachments.countAttachedCeiling(tx, cycle.id, extension))) {
        throw new BudgetAttachmentLimitReachedError(1);
      }
      await this.attachments.markAttached(tx, record.id, finalObjectKey, new Date());
      if (target === 'CYCLE')
        await this.cycles.clearCeilingDocumentPart(tx, cycle.id, extension === 'pdf' ? 'pdf' : 'xlsx');
      await this.audit.record(
        tx,
        budgetAuditEvent(actor, record.organizationId, 'BUDGET_ATTACHMENT.ATTACHED', 'BUDGET_ATTACHMENT', record.id, {
          target,
          cycleId: cycle.id,
        }),
      );
    });
  }

  private async inspect(record: BudgetAttachmentRecord) {
    const format = formatForContentType(record.contentType);
    if (!format) {
      throw new BudgetAttachmentUploadMismatchError();
    }

    return this.inspection.inspect({
      pendingKey: record.objectKey,
      declared: {
        contentType: record.contentType,
        sizeBytes: record.sizeBytes,
      },
      accepts: (prefix, options) => matchesFormat(format, prefix, options),
      finalScope: FINAL_SCOPE,
    });
  }

  /**
   * The answer for a file a simultaneous call may have changed, from its row read again: still awaiting its upload
   * means pending, given up means expired, otherwise done means not awaiting.
   */
  private async answerFromRow(actor: AuthenticatedPrincipal, id: string): Promise<Error> {
    const row = await this.attachments.find(id);
    if (!row || row.uploadedByEmployeeId !== actor.employeeId) return new BudgetAttachmentNotFoundError();
    if (row.status === 'AWAITING_UPLOAD') return new BudgetAttachmentUploadPendingError();

    return row.status === 'EXPIRED'
      ? new BudgetAttachmentUploadExpiredError()
      : new BudgetAttachmentNotAwaitingUploadError();
  }

  private commitCompletion(
    actor: AuthenticatedPrincipal,
    record: BudgetAttachmentRecord,
    finalObjectKey: string,
  ): Promise<void> {
    if (isCycleAttachmentTarget(record.target))
      return this.completeCycleFile(actor, record, finalObjectKey, record.target);
    return record.target === 'PROPOSAL' ||
      record.target === 'ADJUSTMENT_REQUEST' ||
      record.target === 'REVIEW_EXPLANATION'
      ? this.completeProposal(actor, record, finalObjectKey)
      : this.completeVersion(actor, record, finalObjectKey);
  }

  private async completeProposal(
    actor: AuthenticatedPrincipal,
    record: BudgetAttachmentRecord,
    finalObjectKey: string,
  ): Promise<void> {
    await this.runner.run(async (tx) => {
      const locked = await this.attachments.lock(tx, record.id);
      if (!locked) throw new BudgetAttachmentNotFoundError();
      if (locked.status !== 'AWAITING_UPLOAD') throw new BudgetAttachmentNotAwaitingUploadError();

      await this.attachments.markUploaded(tx, record.id, finalObjectKey);
      await this.audit.record(
        tx,
        budgetAuditEvent(actor, record.organizationId, 'BUDGET_ATTACHMENT.UPLOADED', 'BUDGET_ATTACHMENT', record.id, {
          target: record.target,
        }),
      );
    });
  }

  private async completeVersion(
    actor: AuthenticatedPrincipal,
    record: BudgetAttachmentRecord,
    finalObjectKey: string,
  ): Promise<void> {
    this.access.begin(actor);
    await this.runner.run(async (tx) => {
      const version = await this.access.lockEditable(tx, record.versionId!);
      const locked = await this.attachments.lock(tx, record.id);
      if (!locked) throw new BudgetAttachmentNotFoundError();
      if (locked.status !== 'AWAITING_UPLOAD') throw new BudgetAttachmentNotAwaitingUploadError();

      const attachedCount = await this.attachments.countAttachedByVersion(tx, record.versionId!);
      if (attachedCount >= MAX_RECORD_ATTACHMENTS) {
        throw new BudgetAttachmentLimitReachedError(MAX_RECORD_ATTACHMENTS);
      }

      const attachedAt = new Date();
      await this.attachments.markAttached(tx, record.id, finalObjectKey, attachedAt);
      if (version.state === 'CHANGES_REQUESTED') await this.versionForms.clear(tx, version.id);

      await this.history.attachmentAdded(tx, actor, version, {
        attachmentId: record.id,
        fileName: record.fileName,
        contentType: record.contentType,
        sizeBytes: record.sizeBytes,
      });

      await this.audit.record(
        tx,
        budgetAuditEvent(actor, version.organizationId, 'BUDGET_ATTACHMENT.ATTACHED', 'BUDGET_ATTACHMENT', record.id, {
          target: 'VERSION',
          versionId: version.id,
        }),
      );
    });
  }

  /** The file quarantined, if it is still awaiting its upload when its row is locked; false when something else got there first. */
  private async quarantine(actor: AuthenticatedPrincipal, record: BudgetAttachmentRecord): Promise<boolean> {
    return this.runner.run(async (tx) => {
      if (isCycleAttachmentTarget(record.target)) await this.lockWritableCycle(tx, record.cycleId, record.target);
      const locked = await this.attachments.lock(tx, record.id);
      if (!locked || locked.status !== 'AWAITING_UPLOAD') return false;

      await this.attachments.markQuarantined(tx, record.id);
      await this.audit.record(
        tx,
        budgetAuditEvent(
          actor,
          record.organizationId,
          'BUDGET_ATTACHMENT.QUARANTINED',
          'BUDGET_ATTACHMENT',
          record.id,
          {
            target: record.target,
          },
        ),
      );

      return true;
    });
  }

  /** The file given up, if it is still awaiting its upload when its row is locked; the object goes after the commit. */
  private async expireUpload(actor: AuthenticatedPrincipal, record: BudgetAttachmentRecord): Promise<boolean> {
    const done = await this.runner.run(async (tx) => {
      if (isCycleAttachmentTarget(record.target)) await this.lockWritableCycle(tx, record.cycleId, record.target);
      const locked = await this.attachments.lock(tx, record.id);
      if (!locked || locked.status !== 'AWAITING_UPLOAD') return false;

      await this.attachments.markExpired(tx, record.id);
      await this.audit.record(
        tx,
        budgetAuditEvent(actor, record.organizationId, 'BUDGET_ATTACHMENT.EXPIRED', 'BUDGET_ATTACHMENT', record.id, {
          target: record.target,
        }),
      );

      return true;
    });
    if (done) await this.deleteQuietly(record.objectKey);

    return done;
  }

  /** The copy of a failed commit goes unless the row names it (the answer was lost); unreadable, it stays: never a kept file lost. */
  private async withdrawCopy(id: string, finalObjectKey: string): Promise<void> {
    const row = await this.attachments.find(id).catch(() => undefined);
    if (row !== undefined && row?.finalObjectKey !== finalObjectKey) await this.deleteQuietly(finalObjectKey);
  }

  private async deleteQuietly(key: string): Promise<void> {
    try {
      await this.storage.delete(key);
    } catch {
      // Best effort: the bucket's lifecycle rule takes what stays.
    }
  }
}
