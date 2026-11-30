import type { Prisma } from '../../../generated/prisma/client';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { readYearStartFlags } from './commitment-flags.repo';

describe('the batched year-start flag snapshot', () => {
  it('reads the prior-year snapshot and any-commitment presence with one query', async () => {
    const query = jest.fn<Promise<{ requestId: string; flags: string[] }[]>, [Prisma.Sql]>().mockResolvedValue([
      { requestId: 'flagged', flags: ['APPROVED_DESPITE_CROSS_CHECK'] },
      { requestId: 'unflagged', flags: [] },
    ]);
    const got = await readYearStartFlags(
      { $queryRaw: query } as unknown as DbTx,
      ['flagged', 'unflagged', 'new'],
      2026,
    );
    expect(got).toEqual(
      new Map([
        ['flagged', ['APPROVED_DESPITE_CROSS_CHECK']],
        ['unflagged', []],
      ]),
    );
    expect(got.has('new')).toBe(false);
    expect(query).toHaveBeenCalledTimes(1);
    expect(query.mock.calls[0][0].values).toEqual([2026, 'flagged', 'unflagged', 'new', 2026]);
  });

  it('does not read any commitment history for an empty batch', async () => {
    const query = jest.fn();
    await expect(readYearStartFlags({ $queryRaw: query } as unknown as DbTx, [], 2026)).resolves.toEqual(new Map());
    expect(query).not.toHaveBeenCalled();
  });
});
