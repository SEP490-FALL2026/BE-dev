import type { DbTx, TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { AuditApi } from '../../audit/public/audit.api';
import type { DevicesApi } from '../../devices/public/devices.api';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { leaverCutoff } from '../public/usage-retention.policy';
import { CollectorRetentionService } from './collector-retention.service';

describe('collector retention service', () => {
  const tx = {} as DbTx;
  const zero = { aiUsageDays: 0, toolStatusSnapshots: 0, intakeRejections: 0 };
  const organization = { id: 'organization', timeZone: 'Asia/Ho_Chi_Minh' };
  const deleteBatch = jest.fn();
  const deleteOfRegistrations = jest.fn();
  const record = jest.fn();
  const getOrganization = jest.fn();
  const employeesLeftBy = jest.fn();
  const registrationIdsOfHolders = jest.fn();
  const run = jest.fn((work: (tx: DbTx) => Promise<unknown>) => work(tx));
  const service = new CollectorRetentionService(
    { deleteBatch, deleteOfRegistrations },
    { getOrganization, employeesLeftBy } as unknown as OrganizationReadApi,
    { record } as unknown as AuditApi,
    { run } as unknown as TransactionRunner,
    { registrationIdsOfHolders } as unknown as DevicesApi,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    getOrganization.mockResolvedValue(organization);
    deleteBatch.mockResolvedValue(zero);
    deleteOfRegistrations.mockResolvedValue(zero);
    employeesLeftBy.mockResolvedValue([]);
    registrationIdsOfHolders.mockResolvedValue([]);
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

  it('leaverCutoff: last working day 2026-11-20 is kept on 2026-12-19 (+29) and eligible on 2026-12-20 (+30)', () => {
    expect(leaverCutoff('2026-12-19')).toBe('2026-11-19');
    expect(leaverCutoff('2026-12-20')).toBe('2026-11-20');
  });

  it('runs leaver purge even when the 6-month branch deletes nothing and audits HOLDER_LEFT without PII (MUT-15)', async () => {
    employeesLeftBy.mockResolvedValueOnce(['emp-left-1']);
    registrationIdsOfHolders.mockResolvedValueOnce(['reg-1', 'reg-2']);
    deleteOfRegistrations.mockResolvedValueOnce({ aiUsageDays: 4, toolStatusSnapshots: 2, intakeRejections: 1 });

    await expect(service.purge(new Date('2026-12-20T08:00:00Z'))).resolves.toEqual({
      aiUsageDays: 4,
      toolStatusSnapshots: 2,
      intakeRejections: 1,
    });
    expect(employeesLeftBy).toHaveBeenCalledWith('2026-11-20');
    expect(registrationIdsOfHolders).toHaveBeenCalledWith(['emp-left-1']);
    expect(deleteOfRegistrations).toHaveBeenCalledWith(tx, organization.id, ['reg-1', 'reg-2']);
    expect(record).toHaveBeenCalledTimes(1);
    const firstCall = record.mock.calls[0] as [DbTx, { action: string; after: Record<string, unknown> }];
    const auditEvent = firstCall[1];
    expect(auditEvent.action).toBe('COLLECTOR_DATA.PURGED');
    expect(auditEvent.after).toEqual({
      aiUsageDays: 4,
      toolStatusSnapshots: 2,
      intakeRejections: 1,
      before: '2026-11-20',
      reason: 'HOLDER_LEFT',
    });
    expect(JSON.stringify(auditEvent.after)).not.toContain('emp-left-1');
  });
});
