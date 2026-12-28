import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import { GroupSeatReleaseService } from './group-seat-release.service';

describe('GroupSeatReleaseService', () => {
  it('VD-F14p returns only the selected seats in held months after the old approval was fully released', async () => {
    const tx = {} as DbTx;
    const share = {
      requestId: 'group',
      held: true,
      releasedAt: null,
      budgetYear: 2026,
      amountMinor: 600_000n,
      currency: 'VND',
    };
    const amounts = {
      of: jest.fn().mockResolvedValue([
        { ...share, employeeId: 'a' },
        { ...share, employeeId: 'b' },
      ]),
    };
    const readHolds = jest.fn().mockResolvedValue(
      new Map([
        [
          'group',
          new Map([
            ['a', { months: 3, monthlyMinor: 300_000n }],
            ['b', { months: 3, monthlyMinor: 300_000n }],
          ]),
        ],
      ]),
    );
    const lockSeatCommitments = jest
      .fn()
      .mockResolvedValue([{ requestId: 'group', year: 2027, origin: 'YEAR_START', heldMinor: 1_800_000n }]);
    const service = new GroupSeatReleaseService(
      { lockSeatCommitments } as never,
      amounts as never,
      { heldOf: readHolds } as never,
    );

    await expect(service.amountsOf(tx, 'group', ['a'])).resolves.toEqual([
      {
        year: 2027,
        amountMinor: 900_000n,
        months: [
          { month: '2027-01-01', amountMinor: 300_000n },
          { month: '2027-02-01', amountMinor: 300_000n },
          { month: '2027-03-01', amountMinor: 300_000n },
        ],
      },
    ]);
    expect(lockSeatCommitments.mock.invocationCallOrder[0]).toBeLessThan(readHolds.mock.invocationCallOrder[0]);
  });
});
