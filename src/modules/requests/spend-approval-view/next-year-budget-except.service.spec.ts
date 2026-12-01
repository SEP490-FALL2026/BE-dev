import type { BudgetsReadApi } from '../../budgets/public/budgets-read.api';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { SpendWireViewService } from '../spend/spend-wire-view.service';
import type {
  KeptOfRequests,
  YearStartCarriedOverService,
} from '../year-start-commitments/year-start-carried-over.service';
import { NextYearBudgetService } from './next-year-budget.service';

/**
 * The request the approver reads is compared with what the others hold (redesign W8 B1-R3, B1-R1): its own part is `thisMinor`, so it is left out of what the
 * others hold, or its share would be taken twice. What the requests hold is read as the pass of 01/01 judges them, request by request, so no request is left
 * out because its kept share was added (redesign W8 B1-D1); the running cost of the year after counts only the seats no request asked for.
 */
describe('NextYearBudgetService: the request that is read is not one of the others', () => {
  const build = (held: KeptOfRequests) => {
    const budgets = {
      approvedBudgetsOfYear: jest
        .fn()
        .mockResolvedValue(new Map([['cc-1', { baseMinor: 10_000_000n, reserveMinor: 0n, currency: 'VND' }]])),
      runningUncommittedOfYear: jest
        .fn<Promise<Map<string, bigint>>, [string[], number, { withoutRequestOnly?: boolean }]>()
        .mockResolvedValue(new Map()),
    };
    const carried = { keptOfRequests: jest.fn().mockResolvedValue(held) };
    const organizationReads = { businessToday: jest.fn().mockResolvedValue('2027-07-08') };
    const wireView = {
      formatter: jest.fn().mockResolvedValue((minor: bigint) => ({ amount: minor.toString(), currency: 'VND' })),
    };
    const service = new NextYearBudgetService(
      carried as unknown as YearStartCarriedOverService,
      budgets as unknown as BudgetsReadApi,
      organizationReads as unknown as OrganizationReadApi,
      wireView as unknown as SpendWireViewService,
    );

    return { service, budgets, carried };
  };
  const subject = (requestId: string, nextYearAmountMinor: bigint) => ({
    requestId,
    costCenterId: 'cc-1',
    budgetYear: 2027,
    nextYearAmountMinor,
    currency: 'VND',
  });

  it('leaves only the requests it reads a figure for out of what the others hold (N1: a request of the page that keeps nothing of the year after is one of the others), and asks the running cost for the seats no request asked for', async () => {
    const { service, budgets, carried } = build({
      amounts: new Map([
        ['req-self', { costCenterId: 'cc-1', amountMinor: 2_000_000n }],
        ['req-none', { costCenterId: 'cc-1', amountMinor: 1_000_000n }],
      ]),
      considered: new Set(['req-self', 'req-none']),
    });

    const out = await service.of([subject('req-self', 2_000_000n), subject('req-none', 0n)]);

    expect(carried.keptOfRequests).toHaveBeenCalledWith(['cc-1'], 2028);
    expect(budgets.runningUncommittedOfYear.mock.calls[0][2]).toEqual({ withoutRequestOnly: true });
    // 10.000.000 approved - 1.000.000 held by the other request = 9.000.000 left; this request takes its own 2.000.000.
    expect(out.get('req-self')).toMatchObject({
      remaining: { amount: '9000000' },
      remainingAfter: { amount: '7000000' },
      warning: false,
    });
    expect(out.get('req-none')).toBeNull();
  });

  it('R-2: a request that is not yet approved as spend (the pass does not judge it) takes what its approval is asked to keep', async () => {
    const { service } = build({ amounts: new Map(), considered: new Set() });

    const out = await service.of([subject('req-deciding', 3_000_000n)]);

    expect(out.get('req-deciding')).toMatchObject({
      remaining: { amount: '10000000' },
      remainingAfter: { amount: '7000000' },
    });
  });

  it('R-2: a request already approved takes its share as the pass counts it, not the sum it was approved for (a person whose grant failed holds nothing)', async () => {
    const { service } = build({
      amounts: new Map([['req-group', { costCenterId: 'cc-1', amountMinor: 12_000_000n }]]),
      considered: new Set(['req-group']),
    });

    const out = await service.of([subject('req-group', 18_000_000n)]);

    expect(out.get('req-group')).toMatchObject({
      remaining: { amount: '10000000' },
      remainingAfter: { amount: '-2000000' },
      warning: true,
    });
  });

  it('R-2: a request already approved whose seat was revoked before 01/01 holds nothing of the year after, so it has no figure', async () => {
    const { service } = build({ amounts: new Map(), considered: new Set(['req-gone']) });

    expect((await service.of([subject('req-gone', 6_000_000n)])).get('req-gone')).toBeNull();
  });
});
