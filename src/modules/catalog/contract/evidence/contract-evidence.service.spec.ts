import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import { DocumentNotFoundError, DocumentPurposeMismatchError } from '../contract.errors';
import { EvidenceDocumentService } from '../contract-evidence.service';

const tx = {} as DbTx;
const actor: AuthenticatedPrincipal = {
  appUserId: 'it',
  subject: 'it',
  sessionId: 's',
  employeeId: 'e',
  roles: ['IT_ADMIN'],
  directRoles: ['IT_ADMIN'],
};
const owner = { kind: 'MANAGED_DEVICE', id: 'device' } as const;
const input = {
  owner,
  purpose: 'DEVICE_EVIDENCE',
  documentIds: ['B', 'a'],
  now: new Date('2026-12-03T00:00:00Z'),
} as const;

function setup() {
  const documents = {
    lock: jest.fn((_tx: DbTx, id: string) =>
      Promise.resolve({ id, uploadedByAppUserId: 'it', status: 'PENDING_ATTACH', purpose: 'DEVICE_EVIDENCE' }),
    ),
    markAttachedToEvidenceOwner: jest.fn(),
    findReadyOfEvidenceOwner: jest.fn().mockResolvedValue(null),
  };
  const audit = { record: jest.fn() };
  const storage = { createDownloadUrl: jest.fn() };
  const service = new EvidenceDocumentService(
    documents as never,
    { getOrganization: () => Promise.resolve({ id: 'org' }) } as never,
    audit as never,
    {} as never,
    storage as never,
  );
  return { service, documents, audit, storage };
}

describe('documents attached to IT evidence owners', () => {
  it('locks normalized IDs in order and records the owner and timestamp in the calling transaction', async () => {
    const { service, documents, audit } = setup();
    await service.attach(tx, actor, input);
    expect(documents.lock.mock.calls).toEqual([
      [tx, 'a'],
      [tx, 'b'],
    ]);
    expect(documents.markAttachedToEvidenceOwner).toHaveBeenNthCalledWith(1, tx, 'a', owner, input.now);
    expect(audit.record).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({ after: { status: 'READY', evidenceOwnerKind: owner.kind, evidenceOwnerId: owner.id } }),
    );
  });

  it('rejects a purpose incompatible with the owner', async () => {
    const { service, documents } = setup();
    await expect(service.attach(tx, actor, { ...input, purpose: 'RENEWAL_EVIDENCE' })).rejects.toBeInstanceOf(
      DocumentPurposeMismatchError,
    );
    expect(documents.markAttachedToEvidenceOwner).not.toHaveBeenCalled();
  });

  it('hides another uploader’s file', async () => {
    const { service, documents } = setup();
    documents.lock.mockResolvedValue({
      id: 'a',
      uploadedByAppUserId: 'other',
      status: 'PENDING_ATTACH',
      purpose: 'DEVICE_EVIDENCE',
    });
    await expect(service.attach(tx, actor, input)).rejects.toBeInstanceOf(DocumentNotFoundError);
    expect(documents.markAttachedToEvidenceOwner).not.toHaveBeenCalled();
  });

  it('requires a ready file of this owner before signing any link', async () => {
    const { service, documents, storage } = setup();
    await expect(service.issueLink(actor, { owner, documentId: 'other' })).resolves.toBeNull();
    expect(documents.findReadyOfEvidenceOwner).toHaveBeenCalledWith(owner, 'other');
    expect(storage.createDownloadUrl).not.toHaveBeenCalled();
  });
});
