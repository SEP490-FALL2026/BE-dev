import type { BudgetsReadApi } from '../../budgets/public/budgets-read.api';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { SpendWireViewService } from '../spend/spend-wire-view.service';
import type { NextYearBudgetRepo } from './next-year-budget.repo';
import { NextYearBudgetService } from './next-year-budget.service';

/**
 * The request the approver reads is compared with what the others hold (redesign W8 B1-R3): once it is granted its own seat is in the running cost of the
 * year after, so it is left out of that cost, or its share would be taken twice (once as a seat, once as `thisMinor`). What the others kept is read by the rule of
 * the pass of 01/01 seat by seat, so no request is left out because its kept share was added (redesign W8 B1-D1).
 */
describe('NextYearBudgetService: the request that is read is not counted as a running seat', () => {
  it('leaves only the requests it reads a figure for out of what the others hold and of the running cost of the year after (N1: a request of the page that keeps nothing of it is one of the others)', async () => {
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
        .fn<Promise<Map<string, bigint>>, [string[], number, string[]]>()
        .mockResolvedValue(new Map([['cc-1', 1_000_000n]])),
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
      { requestId: 'req-none', costCenterId: 'cc-1', budgetYear: 2027, nextYearAmountMinor: 0n, currency: 'VND' },
    ]);

    const [, , options] = budgets.runningUncommittedOfYear.mock.calls[0];
    expect([...options.exceptRequestIds]).toEqual(['req-self']);
    expect(repo.keptByCostCenter.mock.calls[0][2]).toEqual(['req-self']);
  });
});
