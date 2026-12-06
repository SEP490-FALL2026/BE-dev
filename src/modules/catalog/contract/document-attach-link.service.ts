import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { ObjectStoragePort } from '../../../infrastructure/object-storage/object-storage.port';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { AuditApi } from '../../audit/public/audit.api';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { catalogAuditEvent } from '../catalog-audit-event.mapper';
import { DocumentNotFoundError } from './contract.errors';
import { assertAttachable, LINK_TTL_SECONDS, type DocumentPurpose } from './contract.policy';
import type { DocumentRecord, DocumentRepo } from './document.repo';

interface AttachmentInput {
  organizationId: string;
  documentIds: readonly string[];
  assertPurpose: (purpose: DocumentPurpose) => void;
  attach: (document: DocumentRecord) => Promise<void>;
  after: Record<string, string>;
}

/** Callers supply their established lock order and purpose check; all writes and audit remain in their transaction. */
export async function attachDocumentsInOrder(
  tx: DbTx,
  actor: AuthenticatedPrincipal,
  documents: Pick<DocumentRepo, 'lock'>,
  audit: Pick<AuditApi, 'record'>,
  input: AttachmentInput,
): Promise<void> {
  for (const id of input.documentIds) {
    const document = await documents.lock(tx, id);
    if (!document || document.uploadedByAppUserId !== actor.appUserId) throw new DocumentNotFoundError();
    input.assertPurpose(document.purpose);
    assertAttachable(document.status);
    await input.attach(document);
    await audit.record(
      tx,
      catalogAuditEvent(
        actor,
        input.organizationId,
        'DOCUMENT.ATTACHED',
        'DocumentAttachment',
        document.id,
        { status: document.status },
        { status: 'READY', ...input.after },
      ),
    );
  }
}

export async function signDocumentLink(
  storage: ObjectStoragePort,
  document: Pick<DocumentRecord, 'objectKey' | 'finalObjectKey' | 'fileName' | 'contentType'>,
): Promise<{ url: string; expiresAt: Date }> {
  const expiresAt = new Date(Date.now() + LINK_TTL_SECONDS * 1000);
  const url = await storage.createDownloadUrl({
    // Open the immutable copy when present, never a key an old upload link can still overwrite.
    key: document.finalObjectKey ?? document.objectKey,
    fileName: document.fileName,
    contentType: document.contentType,
    expiresInSeconds: LINK_TTL_SECONDS,
  });
  return { url, expiresAt };
}

export async function requireDocumentOrganization(
  reads: Pick<OrganizationReadApi, 'getOrganization'>,
  tx?: DbTx,
): Promise<NonNullable<Awaited<ReturnType<OrganizationReadApi['getOrganization']>>>> {
  const organization = await reads.getOrganization(tx);
  if (!organization) throw new Error('A document was kept before installation');
  return organization;
}
