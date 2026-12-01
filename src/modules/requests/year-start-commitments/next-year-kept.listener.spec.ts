import { NextYearKeptContributions } from '../../budgets/public/budgets.extension-points';
import { NextYearKeptListener } from './next-year-kept.listener';

describe('NextYearKeptListener (QĐ-104a: the requests tell the budgets what an approval kept of the year after for a seat)', () => {
  const seat = { assignmentId: 'a-1', requestId: 'req-1', employeeId: 'p-1', validUntil: null, expectedEndOn: null };

  it('adds itself to the contributions of the budgets when the module starts, and answers with what the pass of 01/01 would hold for the seats', async () => {
    const contributions = new NextYearKeptContributions();
    const kept = new Map([['a-1', { costCenterId: 'cc-1', amountMinor: 3_300_000n }]]);
    const service = { keptOfSeats: jest.fn().mockResolvedValue(kept) };
    const listener = new NextYearKeptListener(contributions, service as never);
    expect(await contributions.ofSeats([seat], 2027)).toEqual(new Map());

    listener.onModuleInit();

    expect(await contributions.ofSeats([seat], 2027)).toEqual(kept);
    expect(service.keptOfSeats).toHaveBeenCalledWith([seat], 2027, undefined);
  });

  it('declares the extension point it binds', () => {
    expect(NextYearKeptListener.binds).toEqual([NextYearKeptContributions]);
  });
});
