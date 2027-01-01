import { Logger } from '@nestjs/common';
import type { BudgetFactsRepo } from '../budget/budget-facts.repo';
import type { BudgetFactsService } from '../budget/budget-facts.service';
import type { SeatMonthRepo } from '../seat-month/seat-month.repo';
import type { SharedPoolLineFactsService } from '../shared-pool-line/shared-pool-line-facts.service';
import { BudgetTableViewService } from './budget-table-view.service';
import type { BudgetViewNumbersService } from './budget-view-numbers.service';
import type { BudgetViewFigures, BudgetViewRepo } from './budget-view.repo';

const row = (costCenterId: string, currency = 'VND'): BudgetViewFigures => ({
  costCenterId,
  year: 2026,
  currency,
  versionId: null,
  number: null,
  baseMinor: null,
  reserveMinor: null,
  totalMinor: null,
  adjustmentMinor: null,
});

function serviceOver({
  rows = [row('department-a'), row('department-b')],
  spent = [3_000_000n, 4_000_000n],
  company = 12_000_000n,
  withoutCostCenter = 0n,
  pool = 0n,
  cycleCurrency = 'VND',
  reportingCurrency = 'VND',
  enteredReserve = 0n,
  poolDelta = 0n,
}: {
  rows?: BudgetViewFigures[];
  spent?: bigint[];
  company?: bigint;
  withoutCostCenter?: bigint;
  pool?: bigint;
  cycleCurrency?: string | null;
  reportingCurrency?: string;
  enteredReserve?: bigint;
  poolDelta?: bigint;
} = {}) {
  return new BudgetTableViewService(
    { rows: jest.fn().mockResolvedValue(rows) } as unknown as BudgetViewRepo,
    {
      totals: jest.fn().mockResolvedValue(
        new Map(
          rows.map((item, index) => [
            `${item.costCenterId}:${item.year}`,
            {
              committed: 100n,
              spent: spent[index],
              pendingSpend: 200n,
              runningUncommitted: 300n,
              noPriceRightCount: 0,
              priorPeriodAdjustment: 400n,
            },
          ]),
        ),
      ),
      cycle: jest
        .fn()
        .mockResolvedValue(
          cycleCurrency === null
            ? null
            : { currency: cycleCurrency, annualCeilingMinor: 0n, sharedPoolReserveMinor: enteredReserve },
        ),
      lastInvoice: jest.fn().mockResolvedValue(null),
    } as unknown as BudgetViewNumbersService,
    {
      formatter: (currency: string) => Promise.resolve((minor: bigint) => ({ amount: minor.toString(), currency })),
      reportingCurrency: jest.fn().mockResolvedValue(reportingCurrency),
    } as unknown as BudgetFactsService,
    {
      yearTotals: jest.fn().mockResolvedValue({ companyMinor: company, withoutCostCenterMinor: withoutCostCenter }),
    } as unknown as SeatMonthRepo,
    {
      yearFigures: jest.fn().mockResolvedValue({
        idleCostMinor: 0n,
        roleRightMinor: 0n,
        unplacedMinor: 0n,
        emergencySeatMinor: 0n,
        invoiceVarianceMinor: pool,
        invoiceVarianceInReviewMinor: 0n,
        deviceLotPurchasesMinor: 0n,
        replacementKeysMinor: 0n,
        unallocatedMinor: pool,
      }),
    } as unknown as SharedPoolLineFactsService,
    { sharedPoolDeltaOfYear: () => Promise.resolve(poolDelta) } as unknown as BudgetFactsRepo,
    { ofYear: jest.fn().mockResolvedValue(0n) } as never,
  );
}

describe('BudgetTableViewService spendTimingDifference (SPEC S4.3)', () => {
  it('reports +5,000,000 for a 12,000,000 annual invoice with 7,000,000 borne by departments this year', async () => {
    const summary = await serviceOver().summary(2026);

    expect(summary).toMatchObject({
      companySpent: { amount: '12000000', currency: 'VND' },
      totals: { VND: { spent: { amount: '7000000', currency: 'VND' } } },
      spendTimingDifference: { amount: '5000000', currency: 'VND' },
    });
  });

  it.each([
    ['seat-months without a Cost Center', 1_000_000n, 0n, '4000000'],
    ['shared-pool lines', 0n, 2_000_000n, '3000000'],
    ['both unallocated components', 1_000_000n, 2_000_000n, '2000000'],
    ['an exactly reconciled year', 1_000_000n, 4_000_000n, '0'],
  ])('deducts %s once', async (_name, withoutCostCenter, pool, expected) => {
    const summary = await serviceOver({ withoutCostCenter, pool }).summary(2026);

    expect(summary).toHaveProperty('spendTimingDifference', { amount: expected, currency: 'VND' });
  });

  it('preserves a negative variance when Finance confirms a December invoice in the following year', async () => {
    const summary = await serviceOver({ company: 0n, spent: [0n, 0n], pool: 500_000n }).summary(2026);

    expect(summary).toHaveProperty('spendTimingDifference', { amount: '-500000', currency: 'VND' });
  });

  it('returns null when Cost Centers have two currencies', async () => {
    const summary = await serviceOver({ rows: [row('department-a'), row('department-b', 'USD')] }).summary(2026);

    expect(summary).toHaveProperty('spendTimingDifference', null);
  });

  it('returns null when the cycle currency is unavailable', async () => {
    const summary = await serviceOver({ cycleCurrency: null }).summary(2026);

    expect(summary).toHaveProperty('spendTimingDifference', null);
  });

  it('returns null when there is no spent total for the cycle currency', async () => {
    const summary = await serviceOver({ cycleCurrency: 'USD' }).summary(2026);

    expect(summary).toHaveProperty('spendTimingDifference', null);
  });

  it('returns null when the year has no Cost Center totals', async () => {
    const summary = await serviceOver({ rows: [], spent: [] }).summary(2026);

    expect(summary).toHaveProperty('spendTimingDifference', null);
  });
});

describe('effective reserve in the budget summary', () => {
  it('VD-13: 210 million spent is over entered 200 million but under effective 230 million after a transfer', async () => {
    const before = await serviceOver({ pool: 210_000_000n, enteredReserve: 200_000_000n }).summary(2026);
    const after = await serviceOver({
      pool: 210_000_000n,
      enteredReserve: 200_000_000n,
      poolDelta: 30_000_000n,
    }).summary(2026);
    expect(before.sharedPoolOverReserve).toBe(true);
    expect(after.sharedPoolOverReserve).toBe(false);
    expect(after.sharedPoolReserve).toEqual({ amount: '230000000', currency: 'VND' });
  });
});

describe('BudgetTableViewService softwareSpendSplitOf (KPI-1)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('uses facts.reportingCurrency() when the year has no budget cycle', async () => {
    const warnSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);

    const usdSplit = await serviceOver({
      rows: [row('department-a', 'USD')],
      spent: [5_000_000n],
      cycleCurrency: null,
      reportingCurrency: 'USD',
    }).softwareSpendSplitOf(2026);
    expect(usdSplit).toEqual({ departmentMinor: 5_000_000n, withoutCostCenterMinor: 0n, poolMinor: 0n });
    expect(warnSpy).not.toHaveBeenCalled();

    const vndMismatch = await serviceOver({
      rows: [row('department-a', 'VND')],
      spent: [5_000_000n],
      cycleCurrency: null,
      reportingCurrency: 'USD',
    }).softwareSpendSplitOf(2026);
    expect(vndMismatch).toBeNull();
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('expected USD'));
  });

  it('returns null and logs warn when a year with a VND cycle has a USD row', async () => {
    const warnSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);

    const split = await serviceOver({
      rows: [row('department-a', 'USD')],
      spent: [100_000n],
      cycleCurrency: 'VND',
    }).softwareSpendSplitOf(2026);

    expect(split).toBeNull();
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('non-reporting'));
  });

  it('returns null and logs warn when a year has both VND and USD rows', async () => {
    const warnSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);

    const split = await serviceOver({
      rows: [row('department-a', 'VND'), row('department-b', 'USD')],
      spent: [200_000n, 100_000n],
      cycleCurrency: 'VND',
    }).softwareSpendSplitOf(2026);

    expect(split).toBeNull();
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('mixed'));
  });
});
