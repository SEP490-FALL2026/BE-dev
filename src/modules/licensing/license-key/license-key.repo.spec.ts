import type { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { LicenseKeyRepo } from './license-key.repo';

describe('LicenseKeyRepo.lockFreeOfLot', () => {
  it('returns the locked key using the lot as its purchase reference, or null when none is free', async () => {
    const updatedAt = new Date('2026-12-20T00:00:00Z');
    const query = jest
      .fn()
      .mockResolvedValueOnce([
        {
          id: 'key-id',
          subscription_id: 'lot-id',
          license_lot_id: 'lot-id',
          cost_borne: true,
          status: 'IN_STORE',
          assignment_id: null,
          withdrawn_at: null,
          max_activations: 1,
          updated_at: updatedAt,
        },
      ])
      .mockResolvedValueOnce([]);
    const repo = new LicenseKeyRepo({} as PrismaService);
    const tx = { $queryRaw: query } as unknown as DbTx;

    await expect(repo.lockFreeOfLot(tx, 'lot-id')).resolves.toMatchObject({
      id: 'key-id',
      subscriptionId: 'lot-id',
      licenseLotId: 'lot-id',
      status: 'IN_STORE',
      updatedAt,
    });
    await expect(repo.lockFreeOfLot(tx, 'empty-lot')).resolves.toBeNull();
  });
});
