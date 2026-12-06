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

  it('claims simulated readings by provider mode while the model circuit is open', async () => {
    const query = jest.fn<Promise<never[]>, [Prisma.Sql]>(() => Promise.resolve([]));
    const repo = new InvoiceReadingRepo({ $queryRaw: query } as unknown as PrismaService);
    await expect(repo.claimNext('SIMULATED')).resolves.toBeNull();
    expect(query.mock.calls[0][0].sql).toContain('AND provider_mode=?::"AiProviderMode"');
    expect(query.mock.calls[0][0].values).toEqual(['SIMULATED']);
  });

  it('only selects completed MODEL readings for reconciliation', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const repo = new InvoiceReadingRepo({ purchaseInvoiceReading: { findMany } } as unknown as PrismaService);
    await repo.completedByDocumentIds(['document']);
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { documentId: { in: ['document'] }, providerMode: 'MODEL', status: 'COMPLETED' },
      }),
    );
  });
});
