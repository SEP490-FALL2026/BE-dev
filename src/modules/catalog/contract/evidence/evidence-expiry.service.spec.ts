import type { TransactionRunner } from '../../../../infrastructure/database/transaction-runner';
import { ObjectStorageUnavailableError } from '../../../../infrastructure/object-storage/object-storage.errors';
import type { ObjectStoragePort } from '../../../../infrastructure/object-storage/object-storage.port';
import type { AuditApi } from '../../../audit/public/audit.api';
import type { DocumentRepo } from '../document.repo';
import { EvidenceExpiryService } from './evidence-expiry.service';

describe('EvidenceExpiryService (J3)', () => {
  it('deletes storage objects, marks READY rows EXPIRED, records DOCUMENT.EXPIRED, and skips when storage fails', async () => {
    const listReadyKeysOfEvidenceOwner = jest.fn().mockResolvedValue([
      { id: 'doc-1', organizationId: 'org-1', finalObjectKey: 'final/1.png' },
      { id: 'doc-2', organizationId: 'org-1', finalObjectKey: 'final/2.png' },
    ]);
    const lock = jest.fn().mockResolvedValueOnce({ id: 'doc-1', status: 'READY' });
    const markExpired = jest.fn().mockResolvedValue(undefined);
    const documents = {
      listReadyKeysOfEvidenceOwner,
      lock,
      markExpired,
    } as unknown as DocumentRepo;

    const record = jest.fn().mockResolvedValue(undefined);
    const audit = { record } as unknown as AuditApi;
    const runner = {
      run: jest.fn(async (work: (tx: unknown) => Promise<unknown>) => work({})),
    } as unknown as TransactionRunner;
    const del = jest.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new ObjectStorageUnavailableError());
    const storage = { delete: del } as unknown as ObjectStoragePort;

    const service = new EvidenceExpiryService(documents, audit, runner, storage);
    const count = await service.expireEvidence({
      owner: { kind: 'SAAS_ISSUE', id: 'issue-1' },
      now: new Date('2026-12-01T00:00:00Z'),
    });

    expect(count).toBe(1);
    expect(markExpired).toHaveBeenCalledTimes(1);
    expect(markExpired).toHaveBeenCalledWith(expect.anything(), 'doc-1');
    expect(record).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        action: 'DOCUMENT.EXPIRED',
        actorKind: 'SYSTEM',
        before: { status: 'READY' },
        after: { status: 'EXPIRED', reason: 'SAAS_ISSUE_RETENTION' },
      }),
    );
  });

  it('treats missing storage object as already deleted and skips already-expired DB row', async () => {
    const markExpired = jest.fn();
    const documents = {
      listReadyKeysOfEvidenceOwner: jest
        .fn()
        .mockResolvedValue([{ id: 'doc-1', organizationId: 'org-1', finalObjectKey: 'final/missing.png' }]),
      lock: jest.fn().mockResolvedValue({ id: 'doc-1', status: 'EXPIRED' }),
      markExpired,
    } as unknown as DocumentRepo;
    const auditRecord = jest.fn();
    const audit = { record: auditRecord } as unknown as AuditApi;
    const runner = {
      run: jest.fn(async (work: (tx: unknown) => Promise<unknown>) => work({})),
    } as unknown as TransactionRunner;
    const storage = {
      delete: jest.fn().mockRejectedValue(Object.assign(new Error('NotFound'), { name: 'NotFound' })),
    } as unknown as ObjectStoragePort;

    const service = new EvidenceExpiryService(documents, audit, runner, storage);
    const count = await service.expireEvidence({
      owner: { kind: 'SAAS_ISSUE', id: 'issue-1' },
      now: new Date('2026-12-01T00:00:00Z'),
    });

    expect(count).toBe(0);
    expect(markExpired).not.toHaveBeenCalled();
    expect(auditRecord).not.toHaveBeenCalled();
  });

  it('A4: rejects non-SAAS_ISSUE owner kinds before touching storage or DB', async () => {
    const listReadyKeysOfEvidenceOwner = jest.fn();
    const del = jest.fn();
    const service = new EvidenceExpiryService(
      { listReadyKeysOfEvidenceOwner } as unknown as DocumentRepo,
      {} as AuditApi,
      {} as TransactionRunner,
      { delete: del } as unknown as ObjectStoragePort,
    );

    await expect(
      service.expireEvidence({
        owner: { kind: 'OTHER', id: 'x-1' } as never,
        now: new Date('2026-12-01T00:00:00Z'),
      }),
    ).rejects.toThrow('SAAS_ISSUE');

    expect(listReadyKeysOfEvidenceOwner).not.toHaveBeenCalled();
    expect(del).not.toHaveBeenCalled();
  });
});
