import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import { RevocationReadRepo } from '../revocation-read.repo';

describe('RevocationReadRepo.hasPendingGrantTask', () => {
  it('returns true when an open GRANT task exists for the assignment', async () => {
    const count = jest.fn().mockResolvedValue(1);
    const tx = { provisioningTask: { count } } as unknown as DbTx;
    const repo = new RevocationReadRepo({} as never);

    await expect(repo.hasPendingGrantTask(tx, 'asg-1')).resolves.toBe(true);
    expect(count).toHaveBeenCalledWith({
      where: {
        assignmentId: 'asg-1',
        kind: 'GRANT',
        status: { notIn: ['COMPLETED', 'CANCELLED', 'CLOSED_FAILED'] },
      },
    });
  });

  it('returns false when no pending GRANT task exists (e.g. baseline or completed grant)', async () => {
    const count = jest.fn().mockResolvedValue(0);
    const tx = { provisioningTask: { count } } as unknown as DbTx;
    const repo = new RevocationReadRepo({} as never);

    await expect(repo.hasPendingGrantTask(tx, 'asg-2')).resolves.toBe(false);
  });
});
