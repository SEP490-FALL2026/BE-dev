import { Prisma } from '../../../generated/prisma/client';
import type { PrismaService } from '../../../infrastructure/database/prisma.service';
import { InvoiceReadingRepo } from './invoice-reading.repo';

describe('InvoiceReadingRepo claim', () => {
  it('emits a single conditional update that skips locked work and respects not_before', async () => {
    const query = jest.fn<Promise<never[]>, [Prisma.Sql]>(() => Promise.resolve([]));
    const repo = new InvoiceReadingRepo({ $queryRaw: query } as unknown as PrismaService);
    expect(await repo.claimNext()).toBeNull();
    expect(query).toHaveBeenCalledTimes(1);
    const sql = query.mock.calls[0][0].sql.replace(/\s+/gu, ' ');
    expect(sql).toContain("status='PENDING' AND not_before<=now()");
    expect(sql).toContain('ORDER BY created_at,id LIMIT 1 FOR UPDATE SKIP LOCKED');
    expect(sql).toContain("AND status='PENDING' RETURNING");
  });
});
