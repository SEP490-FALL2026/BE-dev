import { toDateColumn } from '../../../core/business-date';
import type { PrismaService } from '../../../infrastructure/database/prisma.service';
import { LicenseLotRepo } from './license-lot.repo';

describe('LicenseLotRepo.listPurchasedSince (T2.6)', () => {
  it('filters purchasedOn >= since and orders by purchasedOn asc, id asc', async () => {
    const findMany = jest.fn().mockResolvedValue([
      {
        id: 'lot-1',
        planId: 'plan-k4',
        purpose: 'STOCK',
        requestId: null,
        responsibleItAdminEmployeeId: 'it-1',
        purchasedOn: new Date('2026-01-01T00:00:00Z'),
      },
      {
        id: 'lot-2',
        planId: 'plan-k4',
        purpose: 'REQUEST',
        requestId: 'req-1',
        responsibleItAdminEmployeeId: null,
        purchasedOn: new Date('2026-01-01T00:00:00Z'),
      },
    ]);
    const repo = new LicenseLotRepo({ licenseLot: { findMany } } as unknown as PrismaService);

    const rows = await repo.listPurchasedSince('2026-01-01');

    expect(findMany).toHaveBeenCalledWith({
      where: { purchasedOn: { gte: toDateColumn('2026-01-01') } },
      select: {
        id: true,
        planId: true,
        purpose: true,
        requestId: true,
        responsibleItAdminEmployeeId: true,
        purchasedOn: true,
      },
      orderBy: [{ purchasedOn: 'asc' }, { id: 'asc' }],
    });
    expect(rows).toEqual([
      {
        id: 'lot-1',
        planId: 'plan-k4',
        purpose: 'STOCK',
        requestId: null,
        responsibleItAdminEmployeeId: 'it-1',
        purchasedOn: '2026-01-01',
      },
      {
        id: 'lot-2',
        planId: 'plan-k4',
        purpose: 'REQUEST',
        requestId: 'req-1',
        responsibleItAdminEmployeeId: null,
        purchasedOn: '2026-01-01',
      },
    ]);
  });
});
