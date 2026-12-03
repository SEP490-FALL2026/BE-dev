import { Inject, Injectable } from '@nestjs/common';
import { EvidenceFileInvalidError } from '../../../core/evidence/evidence.errors';
import { assertEvidenceFileList, requireEvidenceFiles } from '../../../core/evidence/evidence-files.policy';
import { pageOf } from '../../../core/application/pagination';
import { TransactionRunner, type DbTx } from '../../../infrastructure/database/transaction-runner';
import { OBJECT_STORAGE, type ObjectStoragePort } from '../../../infrastructure/object-storage/object-storage.port';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { AuditApi } from '../../audit/public/audit.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { catalogAuditEvent } from '../catalog-audit-event.mapper';
import type { EvidenceOwner, EvidencePurpose } from '../public/catalog.types';
import {
  DocumentAlreadyAttachedError,
  DocumentNotFoundError,
  DocumentNotReadyToAttachError,
  DocumentPurposeMismatchError,
} from './contract.errors';
import { assertEvidenceOwnerPurpose } from './contract.policy';
import { attachDocumentsInOrder, requireDocumentOrganization, signDocumentLink } from './document-attach-link.service';
import { DocumentRepo } from './document.repo';

@Injectable()
export class EvidenceDocumentService {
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
    input: { owner: EvidenceOwner; purpose: EvidencePurpose; documentIds: readonly string[]; now?: Date },
  ): Promise<void> {
    assertEvidenceOwnerPurpose(input.owner.kind, input.purpose);
    const documentIds = assertEvidenceFileList(input.documentIds, 3);
    const organization = await requireDocumentOrganization(this.organizationReads, tx);
    const now = input.now ?? new Date();
    await attachDocumentsInOrder(tx, actor, this.documents, this.audit, {
      organizationId: organization.id,
      documentIds,
      assertPurpose: (purpose) => {
        if (purpose !== input.purpose) throw new DocumentPurposeMismatchError();
      },
      attach: (document) => this.documents.markAttachedToEvidenceOwner(tx, document.id, input.owner, now),
      after: { evidenceOwnerKind: input.owner.kind, evidenceOwnerId: input.owner.id },
    });
  }

  async attachRequired(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    input: { owner: EvidenceOwner; purpose: EvidencePurpose; documentIds?: readonly string[]; now?: Date },
  ): Promise<string[]> {
    const documentIds = assertEvidenceFileList(input.documentIds, 3);
    requireEvidenceFiles(documentIds, { field: 'evidenceDocumentIds', purpose: input.purpose, maxFiles: 3 });
    try {
      await this.attach(tx, actor, { ...input, documentIds });
    } catch (error) {
      if (error instanceof DocumentNotFoundError) throw new EvidenceFileInvalidError('NOT_FOUND');
      if (error instanceof DocumentAlreadyAttachedError) throw new EvidenceFileInvalidError('ALREADY_ATTACHED');
      if (error instanceof DocumentNotReadyToAttachError) throw new EvidenceFileInvalidError('NOT_READY_TO_ATTACH');
      if (error instanceof DocumentPurposeMismatchError) throw new EvidenceFileInvalidError('PURPOSE_MISMATCH');
      throw error;
    }
    return documentIds;
  }

  list(owner: EvidenceOwner, tx?: DbTx) {
    return this.documents.listReadyOfEvidenceOwner(owner, tx);
  }

  async page(owner: EvidenceOwner, query: { page: number; pageSize: number }) {
    const { page, pageSize } = query;
    const [files, total] = await Promise.all([
      this.documents.listReadyOfEvidenceOwner(owner, undefined, { skip: (page - 1) * pageSize, take: pageSize }),
      this.documents.countReadyOfEvidenceOwner(owner),
    ]);
    return pageOf(files, total, page, pageSize);
  }

  async issueLink(actor: AuthenticatedPrincipal, input: { owner: EvidenceOwner; documentId: string }) {
    const document = await this.documents.findReadyOfEvidenceOwner(input.owner, input.documentId);
    if (!document) return null;
    const organization = await requireDocumentOrganization(this.organizationReads);
    const link = await signDocumentLink(this.storage, document);
    await this.runner.run((tx) =>
      this.audit.record(
        tx,
        catalogAuditEvent(actor, organization.id, 'DOCUMENT.LINK_ISSUED', 'DocumentAttachment', document.id, null, {
          expiresAt: link.expiresAt.toISOString(),
        }),
      ),
    );
    return link;
  }
}
