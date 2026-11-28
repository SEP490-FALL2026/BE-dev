import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { ObjectStorageUnavailableError } from '../../../infrastructure/object-storage/object-storage.errors';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { FakeObjectStorage } from '../../../../test/support/fake-object-storage';
import {
  DocumentAlreadyAttachedError,
  DocumentNotFoundError,
  DocumentNotReadyToAttachError,
  DocumentPurposeMismatchError,
} from './contract.errors';
import { assertPurposeAttachesTo } from './contract.policy';
import type { DocumentRecord } from './document.repo';
import { attachDocumentsInOrder, requireDocumentOrganization, signDocumentLink } from './document-attach-link.service';

const tx = {} as DbTx;
const actor: AuthenticatedPrincipal = {
  subject: 'u',
  appUserId: 'u',
  sessionId: 's',
  employeeId: 'e',
  roles: ['IT_ADMIN'],
  directRoles: ['IT_ADMIN'],
};
const file = (over: Partial<DocumentRecord> = {}): DocumentRecord => ({
  id: 'a',
  purpose: 'PURCHASE_DOCUMENT',
  status: 'PENDING_ATTACH',
  fileName: 'proof.pdf',
  contentType: 'application/pdf',
  sizeBytes: 20,
  objectKey: 'pending/a',
  finalObjectKey: 'kept/a',
  uploadedByAppUserId: 'u',
  contractId: null,
  signerEmployeeId: null,
  attachedAt: null,
  createdAt: new Date('2026-11-29T00:00:00Z'),
  ...over,
});
function setup() {
  const documents = { lock: jest.fn((_tx: DbTx, id: string) => Promise.resolve(file({ id }))) };
  const audit = { record: jest.fn() };
  const input = {
    organizationId: 'org',
    documentIds: ['b', 'a'],
    assertPurpose: (purpose: DocumentRecord['purpose']) => assertPurposeAttachesTo(purpose, 'PURCHASE_INVOICE'),
    attach: jest.fn(() => Promise.resolve()),
    after: { purchaseInvoiceId: 'invoice' },
  };
  return { documents, audit, input };
}

describe('the shared document attach and link operations', () => {
  afterEach(() => jest.restoreAllMocks());

  it('keeps caller lock order and records every attachment in the same transaction after its write', async () => {
    const h = setup();
    await attachDocumentsInOrder(tx, actor, h.documents, h.audit, h.input);
    expect(h.documents.lock.mock.calls.map((call) => call[1])).toEqual(['b', 'a']);
    expect(h.input.attach).toHaveBeenCalledTimes(2);
    expect(h.audit.record).toHaveBeenNthCalledWith(
      1,
      tx,
      expect.objectContaining({
        action: 'DOCUMENT.ATTACHED',
        resourceType: 'DocumentAttachment',
        resourceId: 'b',
        before: { status: 'PENDING_ATTACH' },
        after: { status: 'READY', purchaseInvoiceId: 'invoice' },
      }),
    );
    expect(h.input.attach.mock.invocationCallOrder[0]).toBeLessThan(h.audit.record.mock.invocationCallOrder[0]);
    expect(h.audit.record.mock.invocationCallOrder[0]).toBeLessThan(h.documents.lock.mock.invocationCallOrder[1]);
  });

  it.each([
    ['missing', null, DocumentNotFoundError],
    [
      'another uploader before wrong purpose',
      file({ uploadedByAppUserId: 'other', purpose: 'SIGNATURE_RECORD' }),
      DocumentNotFoundError,
    ],
    [
      'wrong purpose before attached state',
      file({ purpose: 'SIGNATURE_RECORD', status: 'READY' }),
      DocumentPurposeMismatchError,
    ],
    ['attached', file({ status: 'READY' }), DocumentAlreadyAttachedError],
    ['not uploaded', file({ status: 'AWAITING_UPLOAD' }), DocumentNotReadyToAttachError],
  ] as const)('preserves the %s refusal without writing or auditing', async (_name, document, error) => {
    const h = setup();
    h.documents.lock.mockResolvedValue(document as never);
    await expect(attachDocumentsInOrder(tx, actor, h.documents, h.audit, h.input)).rejects.toBeInstanceOf(error);
    expect(h.input.attach).not.toHaveBeenCalled();
    expect(h.audit.record).not.toHaveBeenCalled();
  });

  it('propagates a later write failure to the caller transaction without locking another document', async () => {
    const h = setup();
    const failure = new Error('write failed');
    h.input.attach.mockRejectedValue(failure);
    await expect(attachDocumentsInOrder(tx, actor, h.documents, h.audit, h.input)).rejects.toBe(failure);
    expect(h.documents.lock).toHaveBeenCalledTimes(1);
    expect(h.audit.record).not.toHaveBeenCalled();
  });

  it('uses the caller transaction when resolving the organization', async () => {
    const organization = { id: 'org' };
    const reads = { getOrganization: jest.fn().mockResolvedValue(organization) };
    await expect(requireDocumentOrganization(reads as never, tx)).resolves.toBe(organization);
    expect(reads.getOrganization).toHaveBeenCalledWith(tx);
  });

  it('keeps the installation invariant message', async () => {
    const reads = { getOrganization: () => Promise.resolve(null) };
    await expect(requireDocumentOrganization(reads as never)).rejects.toThrow(
      'A document was kept before installation',
    );
  });

  it.each([
    ['kept/a', 'kept/a'],
    [null, 'pending/a'],
  ])('signs the final key %s with the legacy fallback', async (finalObjectKey, key) => {
    jest.spyOn(Date, 'now').mockReturnValue(new Date('2026-11-29T00:00:00Z').getTime());
    const storage = new FakeObjectStorage();
    const link = await signDocumentLink(storage, file({ finalObjectKey }));
    expect(storage.downloadLinks[0]).toMatchObject({
      key,
      fileName: 'proof.pdf',
      contentType: 'application/pdf',
      expiresInSeconds: 300,
    });
    expect(link.expiresAt.toISOString()).toBe('2026-11-29T00:05:00.000Z');
    expect(link.url).toContain('https://storage.example/download/');
  });

  it('propagates a storage outage instead of fabricating a link', async () => {
    const storage = new FakeObjectStorage();
    storage.unavailable.add('createDownloadUrl');
    await expect(signDocumentLink(storage, file())).rejects.toBeInstanceOf(ObjectStorageUnavailableError);
  });
});
