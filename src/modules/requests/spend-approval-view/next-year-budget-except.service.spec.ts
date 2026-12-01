import type { BudgetsReadApi } from '../../budgets/public/budgets-read.api';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { SpendWireViewService } from '../spend/spend-wire-view.service';
import type { NextYearBudgetRepo } from './next-year-budget.repo';
import { NextYearBudgetService } from './next-year-budget.service';

/**
 * The request the approver reads is compared with what the others hold (redesign W8 B1-R3): once it is granted its own seat is in the running cost of the
 * year after, so it is left out of that cost, or its share would be taken twice (once as a seat, once as `thisMinor`).
 */
describe('NextYearBudgetService: the request that is read is not counted as a running seat', () => {
  it('leaves the requests it reads and the requests whose kept share is already added out of the running cost of the year after', async () => {
    const budgets = {
      approvedBudgetsOfYear: jest
        .fn()
        .mockResolvedValue(new Map([['cc-1', { baseMinor: 10_000_000n, reserveMinor: 0n, currency: 'VND' }]])),
      runningUncommittedOfYear: jest
        .fn<Promise<Map<string, bigint>>, [string[], number, { exceptRequestIds: string[] }]>()
        .mockResolvedValue(new Map()),
    };
    const repo = {
      keptByCostCenter: jest
        .fn()
        .mockResolvedValue({ totals: new Map([['cc-1', 1_000_000n]]), requestIds: ['req-other'] }),
    };
    const organizationReads = { businessToday: jest.fn().mockResolvedValue('2027-07-08') };
    const wireView = {
      formatter: jest.fn().mockResolvedValue((minor: bigint) => ({ amount: minor.toString(), currency: 'VND' })),
    };
    const service = new NextYearBudgetService(
      repo as unknown as NextYearBudgetRepo,
      budgets as unknown as BudgetsReadApi,
      organizationReads as unknown as OrganizationReadApi,
      wireView as unknown as SpendWireViewService,
    );

    await service.of([
      {
        requestId: 'req-self',
        costCenterId: 'cc-1',
        budgetYear: 2027,
        nextYearAmountMinor: 2_000_000n,
        currency: 'VND',
      },
    ]);

    const [, , options] = budgets.runningUncommittedOfYear.mock.calls[0];
    expect([...options.exceptRequestIds].sort()).toEqual(['req-other', 'req-self']);
  });
});
