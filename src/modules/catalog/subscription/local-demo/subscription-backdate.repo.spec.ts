import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import { SubscriptionBackdateRepo } from './subscription-backdate.repo';

describe('SubscriptionBackdateRepo', () => {
  const repo = new SubscriptionBackdateRepo();

  it('returns createdAt when the subscription exists, or null when missing', async () => {
    const createdAt = new Date('2026-12-07T08:00:00.000Z');
    const findUnique = jest.fn().mockResolvedValueOnce({ createdAt }).mockResolvedValueOnce(null);
    const tx = { subscription: { findUnique } } as unknown as DbTx;

    await expect(repo.findCreatedAt(tx, 'sub-1')).resolves.toEqual(createdAt);
    await expect(repo.findCreatedAt(tx, 'sub-missing')).resolves.toBeNull();
  });

  it('updates createdAt guarded by previous value and reports whether one row changed', async () => {
    const previous = new Date('2026-12-07T08:00:00.000Z');
    const current = new Date('2026-09-18T08:00:00.000Z');
    const updateMany = jest.fn().mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 });
    const tx = { subscription: { updateMany } } as unknown as DbTx;

    await expect(repo.backdate(tx, 'sub-1', previous, current)).resolves.toBe(true);
    expect(updateMany).toHaveBeenCalledWith({
      where: { id: 'sub-1', createdAt: previous },
      data: { createdAt: current },
    });
    await expect(repo.backdate(tx, 'sub-1', previous, current)).resolves.toBe(false);
  });
});
