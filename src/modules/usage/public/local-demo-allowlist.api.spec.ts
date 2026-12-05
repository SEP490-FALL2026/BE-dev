import type { DbTx, TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { AuditApi } from '../../audit/public/audit.api';
import type { AllowlistRepo } from '../allowlist/allowlist.repo';
import { CollectorAllowlistApplicationNotEligibleError } from '../allowlist/allowlist.errors';
import { LocalDemoAllowlistApi, type LocalDemoAllowlistEntry } from './local-demo-allowlist.api';

describe('local demo allowlist publication', () => {
  const tx = {} as DbTx;
  const entries: LocalDemoAllowlistEntry[] = [
    {
      tool: 'CODEX',
      applicationId: 'app',
      application: { kind: 'SAAS', isCommunicationService: false, retiredAt: null },
    },
  ];
  const publishedAt = new Date('2026-11-01T00:00:00Z');
  const lockNumbering = jest.fn();
  const current = jest.fn();
  const insert = jest.fn();
  const record = jest.fn();
  const run = jest.fn((work: (tx: DbTx) => Promise<unknown>) => work(tx));
  const api = new LocalDemoAllowlistApi(
    { lockNumbering, current } as unknown as AllowlistRepo,
    { insert },
    { record } as unknown as AuditApi,
    { run } as unknown as TransactionRunner,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    current.mockResolvedValue(null);
    insert.mockResolvedValue({ id: 'version' });
  });

  it('inserts the next append-only version with app-user provenance and one operator audit in the same transaction', async () => {
    await expect(api.publishAsOf('org', entries, publishedAt, 'publisher-user', 'Demo')).resolves.toBe('PUBLISHED');
    expect(lockNumbering).toHaveBeenCalledWith(tx, 'org');
    expect(insert).toHaveBeenCalledWith(tx, {
      organizationId: 'org',
      versionNumber: 1,
      entries,
      publishedAt,
      publishedByAppUserId: 'publisher-user',
      reason: 'Demo',
    });
    expect(record).toHaveBeenCalledTimes(1);
    expect(record).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        action: 'DEMO_DATASET.ALLOWLIST_PUBLISHED_AS_OF',
        actorKind: 'OPERATOR',
        actorAppUserId: null,
        resourceType: 'CollectorAllowlistVersion',
        resourceId: 'version',
        after: {
          publishedAt: publishedAt.toISOString(),
          versionNumber: 1,
          reason: 'Demo',
          publishedByAppUserId: 'publisher-user',
        },
      }),
    );
  });

  it('returns PRESENT for the same list even when the original timestamp is repeated, with no writes/audit', async () => {
    current.mockResolvedValue({ versionNumber: 1, publishedAt, entries });
    await expect(api.publishAsOf('org', entries, publishedAt, 'publisher-user', 'Demo')).resolves.toBe('PRESENT');
    expect(insert).not.toHaveBeenCalled();
    expect(record).not.toHaveBeenCalled();
  });

  it.each([new Date('2999-01-01'), new Date('invalid')])('refuses a future or invalid publication time', async (at) => {
    await expect(api.publishAsOf('org', entries, at, 'publisher-user', 'Demo')).rejects.toThrow(RangeError);
    expect(run).not.toHaveBeenCalled();
  });

  it('refuses a changed list at or before the previous publication', async () => {
    current.mockResolvedValue({ versionNumber: 4, publishedAt, entries: [] });
    await expect(api.publishAsOf('org', entries, publishedAt, 'publisher-user', 'Demo')).rejects.toThrow(RangeError);
    expect(insert).not.toHaveBeenCalled();
    expect(record).not.toHaveBeenCalled();
  });

  it('uses judgeApplication to refuse communication applications', async () => {
    await expect(
      api.publishAsOf(
        'org',
        [{ ...entries[0], application: { ...entries[0].application, isCommunicationService: true } }],
        publishedAt,
        'user',
        'Demo',
      ),
    ).rejects.toBeInstanceOf(CollectorAllowlistApplicationNotEligibleError);
    expect(run).not.toHaveBeenCalled();
  });

  it('propagates audit failure to roll the insertion transaction back', async () => {
    record.mockRejectedValueOnce(new Error('audit unavailable'));
    await expect(api.publishAsOf('org', entries, publishedAt, 'user', 'Demo')).rejects.toThrow('audit unavailable');
  });
});
