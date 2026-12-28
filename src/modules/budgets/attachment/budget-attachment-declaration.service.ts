import { Inject, Injectable } from '@nestjs/common';
import { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import { ObjectKeyFactory } from '../../../infrastructure/object-storage/object-key.factory';
import { OBJECT_STORAGE, type ObjectStoragePort } from '../../../infrastructure/object-storage/object-storage.port';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { AuditApi } from '../../audit/public/audit.api';
import { OperatingParametersApi } from '../../operating-parameters/public/operating-parameters.api';
import { budgetAuditEvent, BudgetFactsService } from '../budget/budget-facts.service';
import { BudgetCycleNotFoundError } from '../budget/budget.errors';
import { CycleRepo } from '../cycle/cycle.repo';
import { VersionAccessService } from '../version/version-access.service';
import type { CreateBudgetAttachmentDto, CreateCycleAttachmentDto } from './budget-attachment.dto';
import { BudgetAttachmentLimitReachedError } from './budget-attachment.errors';
import { toBudgetAttachmentWire } from './budget-attachment.mapper';
import {
  assertFileAllowed,
  assertCycleAttachmentWritable,
  CEILING_EXTENSIONS,
  extensionOf,
  MAX_RECORD_ATTACHMENTS,
  MAX_USER_UNATTACHED_ATTACHMENTS,
  PENDING_SCOPE,
  UPLOAD_LINK_SECONDS,
} from './budget-attachment.policy';
import { BudgetAttachmentRepo } from './budget-attachment.repo';
import type { BudgetAttachmentRecord } from './budget-attachment.types';

export interface DeclareAttachmentResult {
  attachment: ReturnType<typeof toBudgetAttachmentWire>;
  upload: {
    url: string;
    method: 'PUT';
    headers: {
      'Content-Type': string;
      'Content-Length': string;
    };
    expiresAt: string;
  };
}

@Injectable()
export class BudgetAttachmentDeclarationService {
  @Inject(CycleRepo)
  private readonly cycles!: CycleRepo;

  constructor(
    private readonly runner: TransactionRunner,
    private readonly attachments: BudgetAttachmentRepo,
    private readonly facts: BudgetFactsService,
    private readonly access: VersionAccessService,
    private readonly parameters: OperatingParametersApi,
    @Inject(OBJECT_STORAGE) private readonly storage: ObjectStoragePort,
    private readonly audit: AuditApi,
    private readonly keys: ObjectKeyFactory,
  ) {}

  async declareVersion(
    actor: AuthenticatedPrincipal,
    versionId: string,
    input: CreateBudgetAttachmentDto,
  ): Promise<DeclareAttachmentResult> {
    this.access.begin(actor);
    const maxBytes = Number(await this.parameters.getValue('DOCUMENT_MAX_SIZE_MB')) * 1024 * 1024;
    const file = assertFileAllowed({ ...input, maxBytes });

    const objectKey = this.keys.create(PENDING_SCOPE);

    const created = await this.runner.run(async (tx) => {
      const version = await this.access.lockEditable(tx, versionId);
      await this.attachments.lockUploader(tx, actor.employeeId);
      const userUnattached = await this.attachments.countUnattachedByEmployee(tx, actor.employeeId);
      if (userUnattached >= MAX_USER_UNATTACHED_ATTACHMENTS) {
        throw new BudgetAttachmentLimitReachedError(MAX_USER_UNATTACHED_ATTACHMENTS);
      }
      const versionAttached = await this.attachments.countAttachedByVersion(tx, versionId);
      if (versionAttached >= MAX_RECORD_ATTACHMENTS) {
        throw new BudgetAttachmentLimitReachedError(MAX_RECORD_ATTACHMENTS);
      }

      const inserted = await this.attachments.insert(tx, {
        organizationId: version.organizationId,
        target: 'VERSION',
        fileName: file.fileName,
        contentType: file.contentType,
        sizeBytes: input.sizeBytes,
        objectKey,
        uploadedByEmployeeId: actor.employeeId,
        versionId,
      });

      await this.audit.record(
        tx,
        budgetAuditEvent(
          actor,
          version.organizationId,
          'BUDGET_ATTACHMENT.DECLARED',
          'BUDGET_ATTACHMENT',
          inserted.id,
          {
            target: 'VERSION',
            versionId,
            fileName: inserted.fileName,
            contentType: inserted.contentType,
            sizeBytes: inserted.sizeBytes,
          },
        ),
      );

      return inserted;
    });

    return this.buildResult(actor, created);
  }

  async declareProposal(
    actor: AuthenticatedPrincipal,
    input: CreateBudgetAttachmentDto,
  ): Promise<DeclareAttachmentResult> {
    return this.declareUnattached(actor, input, 'PROPOSAL');
  }

  async declareAdjustmentRequest(
    actor: AuthenticatedPrincipal,
    input: CreateBudgetAttachmentDto,
  ): Promise<DeclareAttachmentResult> {
    return this.declareUnattached(actor, input, 'ADJUSTMENT_REQUEST');
  }

  declareReviewExplanation(
    actor: AuthenticatedPrincipal,
    input: CreateBudgetAttachmentDto,
  ): Promise<DeclareAttachmentResult> {
    return this.declareUnattached(actor, input, 'REVIEW_EXPLANATION');
  }

  private async declareUnattached(
    actor: AuthenticatedPrincipal,
    input: CreateBudgetAttachmentDto,
    target: 'PROPOSAL' | 'ADJUSTMENT_REQUEST' | 'REVIEW_EXPLANATION',
  ): Promise<DeclareAttachmentResult> {
    const today = await this.facts.today(new Date());
    if (target === 'PROPOSAL') {
      await this.facts.requireHeadOrFutureHeadOfAnyUnit(actor.employeeId, today);
    } else {
      await this.facts.requireHeadOfAnyUnit(actor.employeeId, today);
    }
    const organizationId = await this.facts.organizationId();

    const maxBytes = Number(await this.parameters.getValue('DOCUMENT_MAX_SIZE_MB')) * 1024 * 1024;
    const file = assertFileAllowed({ ...input, maxBytes });

    const objectKey = this.keys.create(PENDING_SCOPE);

    const created = await this.runner.run(async (tx) => {
      await this.attachments.lockUploader(tx, actor.employeeId);
      const userUnattached = await this.attachments.countUnattachedByEmployee(tx, actor.employeeId);
      if (userUnattached >= MAX_USER_UNATTACHED_ATTACHMENTS) {
        throw new BudgetAttachmentLimitReachedError(MAX_USER_UNATTACHED_ATTACHMENTS);
      }

      const inserted = await this.attachments.insert(tx, {
        organizationId,
        target,
        fileName: file.fileName,
        contentType: file.contentType,
        sizeBytes: input.sizeBytes,
        objectKey,
        uploadedByEmployeeId: actor.employeeId,
      });

      await this.audit.record(
        tx,
        budgetAuditEvent(actor, organizationId, 'BUDGET_ATTACHMENT.DECLARED', 'BUDGET_ATTACHMENT', inserted.id, {
          target,
          fileName: inserted.fileName,
          contentType: inserted.contentType,
          sizeBytes: inserted.sizeBytes,
        }),
      );

      return inserted;
    });

    return this.buildResult(actor, created);
  }

  async declareCycle(
    actor: AuthenticatedPrincipal,
    year: number,
    input: CreateCycleAttachmentDto,
  ): Promise<DeclareAttachmentResult> {
    this.facts.requireFinance(actor);
    const organizationId = await this.facts.organizationId();
    const target = input.purpose === 'CEILING' ? 'CYCLE' : 'CYCLE_FORM';
    const maxBytes = Number(await this.parameters.getValue('DOCUMENT_MAX_SIZE_MB')) * 1024 * 1024;
    const file = assertFileAllowed({
      ...input,
      maxBytes,
      allowedExtensions: target === 'CYCLE' ? CEILING_EXTENSIONS : ['xlsx'],
    });
    const objectKey = this.keys.create(PENDING_SCOPE);

    const created = await this.runner.run(async (tx) => {
      const cycle = await this.cycles.lockByYear(tx, organizationId, year, 'UPDATE');
      if (!cycle) throw new BudgetCycleNotFoundError();
      assertCycleAttachmentWritable(cycle, await this.facts.today(new Date(), tx), target);
      if (
        target === 'CYCLE' &&
        (await this.attachments.countAttachedCeiling(tx, cycle.id, extensionOf(file.fileName)))
      ) {
        throw new BudgetAttachmentLimitReachedError(1);
      }
      await this.attachments.lockUploader(tx, actor.employeeId);
      if ((await this.attachments.countUnattachedByEmployee(tx, actor.employeeId)) >= MAX_USER_UNATTACHED_ATTACHMENTS) {
        throw new BudgetAttachmentLimitReachedError(MAX_USER_UNATTACHED_ATTACHMENTS);
      }
      const inserted = await this.attachments.insert(tx, {
        organizationId,
        target,
        ...file,
        sizeBytes: input.sizeBytes,
        objectKey,
        uploadedByEmployeeId: actor.employeeId,
        cycleId: cycle.id,
      });
      await this.audit.record(
        tx,
        budgetAuditEvent(actor, organizationId, 'BUDGET_ATTACHMENT.DECLARED', 'BUDGET_ATTACHMENT', inserted.id, {
          target,
          cycleId: cycle.id,
          ...file,
          sizeBytes: inserted.sizeBytes,
        }),
      );
      return inserted;
    });
    return this.buildResult(actor, created);
  }

  private async buildResult(
    actor: AuthenticatedPrincipal,
    record: BudgetAttachmentRecord,
  ): Promise<DeclareAttachmentResult> {
    const url = await this.storage.createUploadUrl({
      key: record.objectKey,
      contentType: record.contentType,
      contentLength: record.sizeBytes,
      expiresInSeconds: UPLOAD_LINK_SECONDS,
    });

    const people = await this.facts.people([actor.employeeId]);
    const uploader = people.get(actor.employeeId) ?? null;

    return {
      attachment: toBudgetAttachmentWire(record, uploader),
      upload: {
        url,
        method: 'PUT',
        headers: {
          'Content-Type': record.contentType,
          'Content-Length': String(record.sizeBytes),
        },
        expiresAt: new Date(Date.now() + UPLOAD_LINK_SECONDS * 1000).toISOString(),
      },
    };
  }
}
