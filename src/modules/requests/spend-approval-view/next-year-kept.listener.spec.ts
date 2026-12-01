import { NextYearKeptContributions } from '../../budgets/public/budgets.extension-points';
import { NextYearKeptListener } from './next-year-kept.listener';

describe('NextYearKeptListener (QĐ-104a: the requests tell the budgets what an approval kept of the year after)', () => {
  it('adds itself to the contributions of the budgets when the module starts, and answers with what the requests kept', async () => {
    const contributions = new NextYearKeptContributions();
    const kept = new Map([['req-1', { costCenterId: 'cc-1', amountMinor: 3_300_000n }]]);
    const repo = { keptOfRequests: jest.fn().mockResolvedValue(kept) };
    const listener = new NextYearKeptListener(contributions, repo as never);
    expect(await contributions.ofRequests(['req-1'], 2027)).toEqual(new Map());

    listener.onModuleInit();

    expect(await contributions.ofRequests(['req-1'], 2027)).toEqual(kept);
    expect(repo.keptOfRequests).toHaveBeenCalledWith(['req-1'], 2027, undefined);
  });

  it('declares the extension point it binds', () => {
    expect(NextYearKeptListener.binds).toEqual([NextYearKeptContributions]);
  });
});
