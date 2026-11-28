import { Inject, Injectable } from '@nestjs/common';
import { TransactionRunner, type DbTx } from '../../../infrastructure/database/transaction-runner';
import { OBJECT_STORAGE, type ObjectStoragePort } from '../../../infrastructure/object-storage/object-storage.port';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { AuditApi } from '../../audit/public/audit.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { catalogAuditEvent } from '../catalog-audit-event.mapper';
import type { ProvisioningEvidenceFile, ProvisioningEvidencePurpose } from '../public/catalog.types';
import { DocumentPurposeMismatchError } from './contract.errors';
import { attachDocumentsInOrder, requireDocumentOrganization, signDocumentLink } from './document-attach-link.service';
import { DocumentRepo } from './document.repo';

/** Evidence belongs to a task in its caller's transaction, after its task lock and before lower-tier locks. */
@Injectable()
export class ProvisioningEvidenceDocumentService {
  constructor(
    private readonly documents: DocumentRepo,
    private readonly organizationReads: OrganizationReadApi,
    private readonly audit: AuditApi,
    private readonly runner: TransactionRunner,
    @Inject(OBJECT_STORAGE) private readonly storage: ObjectStoragePort,
  ) {}

  async attach(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    input: {
      documentIds: readonly string[];
      provisioningTaskId: string;
      purpose: ProvisioningEvidencePurpose;
      now?: Date;
    },
  ): Promise<void> {
    const organization = await requireDocumentOrganization(this.organizationReads, tx);
    const now = input.now ?? new Date();
    await attachDocumentsInOrder(tx, actor, this.documents, this.audit, {
      organizationId: organization.id,
      documentIds: input.documentIds.map((id) => id.toLowerCase()).sort(),
      assertPurpose: (purpose) => {
        if (purpose !== input.purpose) throw new DocumentPurposeMismatchError();
      },
      attach: (document) =>
        this.documents.markAttachedToProvisioningTask(tx, document.id, input.provisioningTaskId, now),
      after: { provisioningTaskId: input.provisioningTaskId },
    });
  }

  list(taskId: string, tx?: DbTx): Promise<ProvisioningEvidenceFile[]> {
    return this.documents.listReadyOfProvisioningTask(taskId, tx);
  }

  async issueLink(
    actor: AuthenticatedPrincipal,
    input: { provisioningTaskId: string; documentId: string },
  ): Promise<{ url: string; expiresAt: Date } | null> {
    const document = await this.documents.findReadyOfProvisioningTask(input.provisioningTaskId, input.documentId);
    if (!document) return null;
    const organization = await requireDocumentOrganization(this.organizationReads);
    const { expiresAt, url } = await signDocumentLink(this.storage, document);
    await this.runner.run((tx) =>
      this.audit.record(
        tx,
        catalogAuditEvent(actor, organization.id, 'DOCUMENT.LINK_ISSUED', 'DocumentAttachment', document.id, null, {
          expiresAt: expiresAt.toISOString(),
        }),
      ),
    );
    return { url, expiresAt };
  }
}
