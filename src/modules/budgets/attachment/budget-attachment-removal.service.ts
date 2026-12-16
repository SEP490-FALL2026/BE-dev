import { Injectable } from '@nestjs/common';
import { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { AuditApi } from '../../audit/public/audit.api';
import { VersionFormRepo } from '../budget-forms/version-form.repo';
import { budgetAuditEvent, BudgetFactsService } from '../budget/budget-facts.service';
import { BudgetCycleNotFoundError } from '../budget/budget.errors';
import { CycleRepo } from '../cycle/cycle.repo';
import { VersionAccessService } from '../version/version-access.service';
import { VersionHistoryService } from '../version/version-history.service';
import type { BudgetAttachmentWire } from './budget-attachment.dto';
import {
  BudgetAttachmentAlreadyRemovedError,
  BudgetAttachmentInUseError,
  BudgetAttachmentNotFoundError,
} from './budget-attachment.errors';
import { toBudgetAttachmentWire } from './budget-attachment.mapper';
import { assertCycleAttachmentWritable, extensionOf, isCycleAttachmentTarget } from './budget-attachment.policy';
import { BudgetAttachmentRepo } from './budget-attachment.repo';
import type { BudgetAttachmentRecord } from './budget-attachment.types';

@Injectable()
export class BudgetAttachmentRemovalService {
  constructor(
    private readonly runner: TransactionRunner,
    private readonly attachments: BudgetAttachmentRepo,
    private readonly access: VersionAccessService,
    private readonly history: VersionHistoryService,
    private readonly audit: AuditApi,
    private readonly facts: BudgetFactsService,
    private readonly versionForms: VersionFormRepo,
    private readonly cycles: CycleRepo,
  ) {}

  async remove(actor: AuthenticatedPrincipal, versionId: string, attachmentId: string): Promise<BudgetAttachmentWire> {
    this.access.begin(actor);

    const updated = await this.runner.run(async (tx) => {
      const version = await this.access.lockEditable(tx, versionId);
      const record = await this.attachments.lock(tx, attachmentId);

      if (record?.versionId !== versionId) throw new BudgetAttachmentNotFoundError();
      this.assertRemovable(record);

      const removedAt = new Date();
      await this.attachments.markRemoved(tx, record.id, actor.employeeId, removedAt);
      if (version.state === 'CHANGES_REQUESTED') await this.versionForms.clear(tx, versionId);

      await this.history.attachmentRemoved(tx, actor, version, {
        attachmentId: record.id,
        fileName: record.fileName,
        contentType: record.contentType,
        sizeBytes: record.sizeBytes,
      });

      await this.audit.record(
        tx,
        budgetAuditEvent(actor, version.organizationId, 'BUDGET_ATTACHMENT.REMOVED', 'BUDGET_ATTACHMENT', record.id, {
          target: 'VERSION',
          versionId: version.id,
        }),
      );

      return {
        ...record,
        status: 'REMOVED' as const,
        removedAt,
        removedByEmployeeId: actor.employeeId,
      };
    });

    return this.wire(updated, actor.employeeId);
  }

  async removeCycle(actor: AuthenticatedPrincipal, year: number, attachmentId: string): Promise<BudgetAttachmentWire> {
    this.facts.requireFinance(actor);
    const organizationId = await this.facts.organizationId();
    const updated = await this.runner.run(async (tx) => {
      const cycle = await this.cycles.lockByYear(tx, organizationId, year, 'UPDATE');
      if (!cycle) throw new BudgetCycleNotFoundError();
      const record = await this.attachments.lock(tx, attachmentId);
      if (record?.cycleId !== cycle.id || !isCycleAttachmentTarget(record.target))
        throw new BudgetAttachmentNotFoundError();
      assertCycleAttachmentWritable(cycle, await this.facts.today(new Date(), tx), record.target);
      this.assertRemovable(record);
      if (record.target === 'CYCLE_FORM' && (await this.versionForms.isFormInUse(tx, attachmentId))) {
        throw new BudgetAttachmentInUseError();
      }
      const removedAt = new Date();
      await this.attachments.markRemoved(tx, attachmentId, actor.employeeId, removedAt);
      if (record.target === 'CYCLE') {
        await this.cycles.clearCeilingDocumentPart(
          tx,
          cycle.id,
          extensionOf(record.fileName) === 'pdf' ? 'pdf' : 'xlsx',
        );
      }
      await this.audit.record(
        tx,
        budgetAuditEvent(actor, organizationId, 'BUDGET_ATTACHMENT.REMOVED', 'BUDGET_ATTACHMENT', attachmentId, {
          target: record.target,
          cycleId: cycle.id,
        }),
      );
      return { ...record, status: 'REMOVED' as const, removedAt, removedByEmployeeId: actor.employeeId };
    });
    return this.wire(updated, actor.employeeId);
  }

  private async wire(updated: BudgetAttachmentRecord, removerId: string) {
    const people = await this.facts.people([updated.uploadedByEmployeeId, removerId]);
    const uploader = people.get(updated.uploadedByEmployeeId) ?? null;
    const remover = people.get(removerId) ?? null;

    return toBudgetAttachmentWire(updated, uploader, remover);
  }

  private assertRemovable(record: BudgetAttachmentRecord): void {
    if (record.status === 'REMOVED') {
      throw new BudgetAttachmentAlreadyRemovedError();
    }

    if (record.status !== 'ATTACHED') {
      throw new BudgetAttachmentNotFoundError();
    }
  }
}
