import { RequestAnalysisRepo, sourceRevisionOf } from './request-analysis.repo';
import { Prisma } from '../../../generated/prisma/client';
import type { PrismaService } from '../../../infrastructure/database/prisma.service';

describe('invocation source revisions', () => {
  it('includes the subject identity so two requests with identical model context cannot collide', () => {
    expect(sourceRevisionOf('REQUEST', 'one', 'fingerprint', 1)).toBe('REQUEST:one:fingerprint:1');
    expect(sourceRevisionOf('REQUEST', 'two', 'fingerprint', 1)).toBe('REQUEST:two:fingerprint:1');
  });

  it('separates subject kinds and the one retry', () => {
    expect(sourceRevisionOf('TICKET', 'one', 'fingerprint', 2)).toBe('TICKET:one:fingerprint:2');
    expect(sourceRevisionOf('GROUP', 'one', 'fingerprint', 1)).toBe('GROUP:one:fingerprint:1');
  });

  it('emits one atomic claim with the due-time, pending-state and SKIP LOCKED guards', async () => {
    const query = jest.fn<Promise<never[]>, [Prisma.Sql]>(() => Promise.resolve([]));
    const repo = new RequestAnalysisRepo({ $queryRaw: query } as unknown as PrismaService);
    expect(await repo.claimNext()).toBeNull();
    expect(query).toHaveBeenCalledTimes(1);
    const sql = query.mock.calls[0][0].sql.replace(/\s+/gu, ' ');
    expect(sql).toContain("status='PENDING' AND not_before<=now()");
    expect(sql).toContain('ORDER BY created_at,id LIMIT 1 FOR UPDATE SKIP LOCKED');
    expect(sql).toContain("AND status='PENDING' RETURNING");
  });
});
