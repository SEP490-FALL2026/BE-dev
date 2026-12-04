import type { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { GhostSeatRepo } from './ghost-seat.repo';

describe('GhostSeatRepo pause updates', () => {
  it('clears the long-leave flag when clearing the paused timestamp', async () => {
    const error = new Error('Stop after capturing the update');
    const update = jest.fn().mockRejectedValue(error);
    const tx = { ghostSeatRecommendation: { update } } as unknown as DbTx;
    const repo = new GhostSeatRepo({} as PrismaService);

    await expect(repo.update(tx, 'recommendation', { pausedAt: null })).rejects.toBe(error);
    expect(update).toHaveBeenCalledWith({
      where: { id: 'recommendation' },
      data: { pausedAt: null, pausedForLeave: false, updatedAt: expect.any(Date) as unknown },
    });
  });
});
