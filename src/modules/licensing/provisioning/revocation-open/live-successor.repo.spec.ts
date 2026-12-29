import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import { AssignmentChainRepo } from '../../seat-history/assignment-chain.repo';

describe('AssignmentChainRepo.liveSuccessorOf (T5a)', () => {
  it('returns the last open personal assignment in the forward chain for the same employee', async () => {
    const $queryRaw = jest.fn().mockResolvedValue([{ id: 'asg-next-period' }]);
    const tx = { $queryRaw } as unknown as DbTx;
    const repo = new AssignmentChainRepo({} as never);

    await expect(repo.liveSuccessorOf(tx, 'asg-old', 'emp-1')).resolves.toBe('asg-next-period');
    expect($queryRaw).toHaveBeenCalledTimes(1);
    const firstCall = $queryRaw.mock.calls[0] as [readonly string[]] | undefined;
    const sqlStrings = (firstCall?.[0] ?? []).join(' ');
    expect(sqlStrings).toContain('predecessor_id');
    expect(sqlStrings).toContain('valid_until');
    expect(sqlStrings).toContain('IS NULL');
    expect(sqlStrings).toContain('employee_id');
  });

  it('returns null when no open successor exists in the forward chain', async () => {
    const $queryRaw = jest.fn().mockResolvedValue([]);
    const tx = { $queryRaw } as unknown as DbTx;
    const repo = new AssignmentChainRepo({} as never);

    await expect(repo.liveSuccessorOf(tx, 'asg-ended', 'emp-1')).resolves.toBeNull();
  });
});
