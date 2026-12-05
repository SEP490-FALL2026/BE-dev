import type { DbTx, TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { AuditApi } from '../../audit/public/audit.api';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { CollectorRetentionService } from './collector-retention.service';

describe('collector retention service', () => {
  const tx = {} as DbTx;
  const zero = { aiUsageDays: 0, toolStatusSnapshots: 0, intakeRejections: 0 };
  const organization = { id: 'organization', timeZone: 'Asia/Ho_Chi_Minh' };
  const deleteBatch = jest.fn();
  const record = jest.fn();
  const getOrganization = jest.fn();
  const run = jest.fn((work: (tx: DbTx) => Promise<unknown>) => work(tx));
  const service = new CollectorRetentionService(
    { deleteBatch },
    { getOrganization } as unknown as OrganizationReadApi,
    { record } as unknown as AuditApi,
    { run } as unknown as TransactionRunner,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    getOrganization.mockResolvedValue(organization);
    deleteBatch.mockResolvedValue(zero);
  });

  it('uses the business date and audits the nonempty batch in the deletion transaction', async () => {
    const counts = { aiUsageDays: 2, toolStatusSnapshots: 1, intakeRejections: 3 };
    deleteBatch.mockResolvedValueOnce(counts);
    await expect(service.purge(new Date('2026-08-30T17:30:00Z'))).resolves.toEqual(counts);
    expect(deleteBatch).toHaveBeenCalledWith(tx, organization.id, '2026-02-28', organization.timeZone);
    expect(record).toHaveBeenCalledTimes(1);
    expect(record).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        organizationId: organization.id,
        actorKind: 'SYSTEM',
        actorAppUserId: null,
        actorRoles: [],
        action: 'COLLECTOR_DATA.PURGED',
        resourceType: 'Organization',
        resourceId: organization.id,
        before: null,
        after: { ...counts, before: '2026-02-28' },
      }),
    );
  });

  it('continues full batches and returns their total', async () => {
    deleteBatch
      .mockResolvedValueOnce({ aiUsageDays: 5000, toolStatusSnapshots: 0, intakeRejections: 1 })
      .mockResolvedValueOnce({ aiUsageDays: 3, toolStatusSnapshots: 0, intakeRejections: 0 });
    await expect(service.purge(new Date())).resolves.toEqual({
      aiUsageDays: 5003,
      toolStatusSnapshots: 0,
      intakeRejections: 1,
    });
    expect(run).toHaveBeenCalledTimes(2);
    expect(record).toHaveBeenCalledTimes(2);
  });

  it('does not audit an empty purge or a repeat on the same day', async () => {
    await expect(service.purge(new Date())).resolves.toEqual(zero);
    await expect(service.purge(new Date())).resolves.toEqual(zero);
    expect(deleteBatch).toHaveBeenCalledTimes(2);
    expect(record).not.toHaveBeenCalled();
  });

  it('does nothing before organization setup', async () => {
    getOrganization.mockResolvedValue(null);
    await expect(service.purge()).resolves.toEqual(zero);
    expect(run).not.toHaveBeenCalled();
  });

  it('propagates an audit failure so the runner rolls back the batch', async () => {
    deleteBatch.mockResolvedValueOnce({ ...zero, aiUsageDays: 1 });
    record.mockRejectedValueOnce(new Error('audit unavailable'));
    await expect(service.purge()).rejects.toThrow('audit unavailable');
  });
});
