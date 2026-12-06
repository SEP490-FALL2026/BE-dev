import type { Prisma } from '../../../generated/prisma/client';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { CollectorRetentionRepo } from './collector-retention.repo';

describe('collector retention repository', () => {
  it('limits each scoped delete to 5000, uses strict business cutoffs and skips competing locks', async () => {
    const execute = jest
      .fn<Promise<number>, [Prisma.Sql]>()
      .mockResolvedValueOnce(2)
      .mockResolvedValueOnce(3)
      .mockResolvedValueOnce(1);
    const repo = new CollectorRetentionRepo();
    await expect(
      repo.deleteBatch({ $executeRaw: execute } as unknown as DbTx, 'org', '2026-02-28', 'Asia/Ho_Chi_Minh'),
    ).resolves.toEqual({ aiUsageDays: 2, toolStatusSnapshots: 3, intakeRejections: 1 });
    const queries = execute.mock.calls.map(([query]) => query);
    expect(queries).toHaveLength(3);
    for (const query of queries) {
      expect(query.sql).toContain('organization_id =');
      expect(query.sql).toContain('FOR UPDATE SKIP LOCKED');
      expect(query.values).toContain('org');
      expect(query.values).toContain('2026-02-28');
      expect(query.values).toContain(5000);
    }
    expect(queries[0].sql).toContain('usage_date <');
    expect(queries[1].sql).toContain('observed_at <');
    expect(queries[2].sql).toContain('rejected_at <');
    for (const query of queries.slice(1)) {
      expect(query.sql).toContain('AT TIME ZONE');
      expect(query.values).toContain('Asia/Ho_Chi_Minh');
    }
  });
});
