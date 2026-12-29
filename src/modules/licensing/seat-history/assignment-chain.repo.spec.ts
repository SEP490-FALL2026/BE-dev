import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { AssignmentChainRepo } from './assignment-chain.repo';

describe('AssignmentChainRepo.grantsOfChains', () => {
  it('returns the last two distinct requests for each record, including a carried-over baseline and handover', async () => {
    const row = (assignment_id: string, request_id: string, renewed_end: string | null = null) => ({
      assignment_id,
      request_id,
      renewed_end,
    });
    const queryRaw = jest
      .fn()
      .mockResolvedValue([
        row('a1', 'r1'),
        row('a2', 'r2', '2027-03-15'),
        row('a2', 'r1'),
        row('a3', 'r3', '2027-06-15'),
        row('a3', 'r2', '2027-03-15'),
        row('a3', 'r1'),
        row('baseline-renewal', 'r4', '2027-03-15'),
        row('handover', 'r2', '2027-03-15'),
        row('handover', 'r2', '2027-03-15'),
        row('handover', 'r1'),
      ]);
    const ids = ['a1', 'a2', 'a3', 'baseline-renewal', 'handover'];
    const repo = new AssignmentChainRepo({} as never);

    const actual = await repo.grantsOfChains({ $queryRaw: queryRaw as DbTx['$queryRaw'] }, ids);

    const request = (requestId: string, previousRequestId: string | null, renewedEnd: string | null = null) => ({
      requestId,
      previousRequestId,
      renewedEnd,
    });
    expect(actual).toEqual(
      new Map([
        ['a1', request('r1', null)],
        ['a2', request('r2', 'r1', '2027-03-15')],
        ['a3', request('r3', 'r2', '2027-06-15')],
        ['baseline-renewal', request('r4', null, '2027-03-15')],
        ['handover', request('r2', 'r1', '2027-03-15')],
      ]),
    );
  });
});
