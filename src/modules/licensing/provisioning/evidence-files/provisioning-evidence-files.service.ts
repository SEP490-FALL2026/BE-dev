import { Injectable } from '@nestjs/common';
import { requireEvidenceFiles } from '../../../../core/evidence/evidence-files.policy';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import { CatalogApi } from '../../../catalog/public/catalog.api';
import { DocumentAttachRefusedError } from '../../../catalog/public/catalog.errors';
import type { ProvisioningEvidencePurpose } from '../../../catalog/public/catalog.types';
import { OrganizationReadApi } from '../../../organization/public/organization-read.api';
import { EmployeeNotStartedError } from '../../../organization/public/organization.errors';
import { ProvisioningTaskNotFoundError } from '../../public/licensing.errors';
import { ProvisioningTaskFrame } from '../provisioning-task-frame.service';
import { ProvisioningTaskRepo } from '../provisioning-task.repo';
import {
  ProvisioningNotInChargeError,
  ProvisioningEvidenceFileNotFoundError,
  ProvisioningEvidenceFileInvalidError,
} from '../provisioning.errors';
import { assertItAdmin } from '../provisioning.policy';
import { EVIDENCE_FILES_MAX, assertEvidenceFileList } from './provisioning-evidence-files.policy';

@Injectable()
export class ProvisioningEvidenceFilesService {
  constructor(
    private readonly catalog: CatalogApi,
    private readonly tasks: ProvisioningTaskRepo,
    private readonly frame: ProvisioningTaskFrame,
    private readonly organizationReads: OrganizationReadApi,
  ) {}

  async attach(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    taskId: string,
    ids: readonly string[] | undefined,
    purpose: ProvisioningEvidencePurpose,
    now: Date = new Date(),
    options: { required: boolean; field?: string } = { required: false },
  ): Promise<string[]> {
    const documentIds = assertEvidenceFileList(ids);
    if (options.required) {
      requireEvidenceFiles(documentIds, {
        field: options.field ?? 'evidenceDocumentIds',
        purpose,
        maxFiles: EVIDENCE_FILES_MAX,
      });
    }
    if (documentIds.length === 0) return [];
    try {
      await this.catalog.attachProvisioningEvidence(tx, actor, {
        documentIds,
        provisioningTaskId: taskId,
        purpose,
        now,
      });
    } catch (error) {
      if (error instanceof DocumentAttachRefusedError) throw new ProvisioningEvidenceFileInvalidError(error.problem);
      throw error;
    }
    return documentIds;
  }

  async list(actor: AuthenticatedPrincipal, taskId: string): Promise<EvidenceFileView[]> {
    const id = await this.requireReadable(actor, taskId);
    const files = await this.catalog.listProvisioningEvidence(id);
    return files.map<EvidenceFileView>(({ purpose, ...file }) => ({
      ...file,
      stage: purpose === 'PROVISIONING_EVIDENCE' ? 'COMPLETION' : 'ACCESS_CUT',
    }));
  }

  async link(actor: AuthenticatedPrincipal, taskId: string, fileId: string): Promise<{ url: string; expiresAt: Date }> {
    const id = await this.requireReadable(actor, taskId);
    const link = await this.catalog.issueProvisioningEvidenceLink(actor, {
      provisioningTaskId: id,
      documentId: fileId,
    });
    if (!link) throw new ProvisioningEvidenceFileNotFoundError();
    return link;
  }

  private async requireReadable(actor: AuthenticatedPrincipal, taskId: string): Promise<string> {
    const superAdmin = actor.roles.includes('SUPER_ADMIN');
    if (!superAdmin) assertItAdmin(actor);
    const organization = await this.organizationReads.getOrganization();
    if (!organization) throw new ProvisioningTaskNotFoundError();
    const task = await this.tasks.findInOrganization(taskId, organization.id);
    if (!task) throw new ProvisioningTaskNotFoundError();
    if (superAdmin) return task.id;
    try {
      await this.frame.requireActingItAdmin(undefined, actor, {
        beneficiaryEmployeeId: task.assignment.employeeId,
        taskId: task.id,
      });
    } catch (error) {
      if (error instanceof ProvisioningNotInChargeError || error instanceof EmployeeNotStartedError)
        throw new ProvisioningTaskNotFoundError();
      throw error;
    }
    return task.id;
  }
}

export interface EvidenceFileView {
  id: string;
  stage: 'COMPLETION' | 'ACCESS_CUT';
  fileName: string;
  contentType: string;
  sizeBytes: number;
  attachedAt: Date;
}
