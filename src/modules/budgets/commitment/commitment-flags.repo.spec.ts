import type { Prisma } from '../../../generated/prisma/client';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { readYearStartFlags } from './commitment-flags.repo';

describe('the batched year-start flag snapshot', () => {
  it('reads the flags of the most recent earlier commitment of each request with one query', async () => {
    const query = jest.fn<Promise<{ requestId: string; flags: string[] }[]>, [Prisma.Sql]>().mockResolvedValue([
      { requestId: 'flagged', flags: ['APPROVED_DESPITE_CROSS_CHECK'] },
      { requestId: 'unflagged', flags: [] },
    ]);
    const got = await readYearStartFlags(
      { $queryRaw: query } as unknown as DbTx,
      ['flagged', 'unflagged', 'new'],
      2027,
    );
    expect(got).toEqual(
      new Map([
        ['flagged', ['APPROVED_DESPITE_CROSS_CHECK']],
        ['unflagged', []],
      ]),
    );
    expect(got.has('new')).toBe(false);
    expect(query).toHaveBeenCalledTimes(1);
    const sql = query.mock.calls[0][0];
    expect(sql.values).toEqual(['flagged', 'unflagged', 'new', 2027]);
    // Earlier years only (not the year being created), the latest of them first, whatever the gap to the year being created.
    expect(sql.sql).toContain('"year" <');
    expect(sql.sql).toContain('ORDER BY "request_id", "year" DESC');
  });

  it('does not read any commitment history for an empty batch', async () => {
    const query = jest.fn();
    await expect(readYearStartFlags({ $queryRaw: query } as unknown as DbTx, [], 2027)).resolves.toEqual(new Map());
    expect(query).not.toHaveBeenCalled();
  });
});
