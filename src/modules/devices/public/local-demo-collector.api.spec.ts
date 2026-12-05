import type { DbTx, TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { AuditApi } from '../../audit/public/audit.api';
import type { CollectorBackdateRepo } from '../registry/local-demo/collector-backdate.repo';
import { LocalDemoCollectorApi } from './local-demo-collector.api';

describe('local demo collector backdating', () => {
  const tx = {} as DbTx;
  const previous = new Date('2026-12-01T00:00:00Z');
  const from = new Date('2026-11-01T00:00:00Z');
  const lockRegistration = jest.fn();
  const setCollectionStart = jest.fn();
  const lockCredential = jest.fn();
  const setLastAccepted = jest.fn();
  const record = jest.fn();
  const run = jest.fn((work: (tx: DbTx) => Promise<unknown>) => work(tx));
  const repo = { lockRegistration, setCollectionStart, lockCredential, setLastAccepted };
  const api = new LocalDemoCollectorApi(
    repo as unknown as CollectorBackdateRepo,
    { record } as unknown as AuditApi,
    { run } as unknown as TransactionRunner,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    lockRegistration.mockResolvedValue({
      organizationId: 'org',
      endedAt: null,
      retiredAt: null,
      collectorInstalled: true,
      acknowledgedFrom: previous,
      collectionStoppedAt: null,
    });
    lockCredential.mockResolvedValue({ organizationId: 'org', lastAcceptedAt: previous });
  });

  it('moves only the collection projection backwards and audits in the same transaction', async () => {
    await expect(api.backdateCollectionStart('registration', from)).resolves.toBe(true);
    expect(setCollectionStart).toHaveBeenCalledWith(tx, 'registration', from);
    expect(record).toHaveBeenCalledTimes(1);
    expect(record).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        actorKind: 'OPERATOR',
        actorAppUserId: null,
        organizationId: 'org',
        action: 'DEMO_DATASET.COLLECTION_BACKDATED',
        resourceType: 'DeviceRegistration',
        resourceId: 'registration',
        before: { acknowledgedFrom: previous.toISOString() },
        after: { acknowledgedFrom: from.toISOString() },
      }),
    );
  });

  it.each([
    { acknowledgedFrom: null },
    { collectionStoppedAt: previous },
    { endedAt: previous },
    { retiredAt: previous },
    { collectorInstalled: false },
    { acknowledgedFrom: from },
    { acknowledgedFrom: new Date('2026-10-01') },
  ])(
    'does not move waiting, stopped, ended, retired, uninstalled, equal or earlier registrations: %o',
    async (changes) => {
      lockRegistration.mockResolvedValue({
        organizationId: 'org',
        endedAt: null,
        retiredAt: null,
        collectorInstalled: true,
        acknowledgedFrom: previous,
        collectionStoppedAt: null,
        ...changes,
      });
      await expect(api.backdateCollectionStart('registration', from)).resolves.toBe(false);
      expect(setCollectionStart).not.toHaveBeenCalled();
      expect(record).not.toHaveBeenCalled();
    },
  );

  it('returns false for a missing registration or credential', async () => {
    lockRegistration.mockResolvedValue(null);
    lockCredential.mockResolvedValue(null);
    await expect(api.backdateCollectionStart('missing', from)).resolves.toBe(false);
    await expect(api.setLastAccepted('missing', from)).resolves.toBe(false);
    expect(record).not.toHaveBeenCalled();
  });

  it('sets the exact historic last accepted instant and audits only a change', async () => {
    await expect(api.setLastAccepted('credential', from)).resolves.toBe(true);
    expect(setLastAccepted).toHaveBeenCalledWith(tx, 'credential', from);
    expect(record).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        action: 'DEMO_DATASET.LAST_ACCEPTED_SET',
        actorKind: 'OPERATOR',
        actorAppUserId: null,
        resourceType: 'DeviceCredential',
        resourceId: 'credential',
        before: { lastAcceptedAt: previous.toISOString() },
        after: { lastAcceptedAt: from.toISOString() },
      }),
    );
    lockCredential.mockResolvedValueOnce({ organizationId: 'org', lastAcceptedAt: from });
    await expect(api.setLastAccepted('credential', from)).resolves.toBe(false);
    expect(record).toHaveBeenCalledTimes(1);
  });

  it.each([new Date('2999-01-01'), new Date('invalid')])('refuses future or invalid last acceptance', async (at) => {
    await expect(api.setLastAccepted('credential', at)).rejects.toThrow(RangeError);
    expect(run).not.toHaveBeenCalled();
  });

  it('propagates an audit failure so a changed collection start rolls back', async () => {
    record.mockRejectedValueOnce(new Error('audit unavailable'));
    await expect(api.backdateCollectionStart('registration', from)).rejects.toThrow('audit unavailable');
  });
});
