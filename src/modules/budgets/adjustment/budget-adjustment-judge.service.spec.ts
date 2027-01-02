import type { BusinessDate } from '../../../core/business-date';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { CatalogApi } from '../../catalog/public/catalog.api';
import type { SeatLedgerApi } from '../../catalog/public/seat-ledger.api';
import type { SubscriptionPeriodApi } from '../../catalog/public/subscription-period.api';
import type { LicensingSeatMonthApi } from '../../licensing/public/licensing-seat-month.api';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { BudgetFactsRepo } from '../budget/budget-facts.repo';
import type { BudgetFactsService } from '../budget/budget-facts.service';
import type { ProposalRepo } from '../budget/proposal.repo';
import type { VersionRepo } from '../budget/version.repo';
import type { CycleRecord } from '../cycle/cycle.repo';
import type { BudgetReviewFiguresService } from '../review/budget-review-figures.service';
import type { LicenseLotCostService } from '../shared-pool-line/license-lot-cost.service';
import type { RunningMonthPoolEstimateService } from '../shared-pool-line/running-month-pool-estimate.service';
import { SharedPoolLineFactsService } from '../shared-pool-line/shared-pool-line-facts.service';
import type { SharedPoolLineRepo } from '../shared-pool-line/shared-pool-line.repo';
import { BudgetAdjustmentOverPoolRemainingError } from './budget-adjustment.errors';
import type { AdjustmentShape } from './budget-adjustment.types';
import { BudgetAdjustmentJudgeService } from './budget-adjustment-judge.service';

const TX = {} as DbTx;

const stub = <T>(partial: Partial<T>): T => partial as T;

const cycleOf = (year: number, sharedPoolReserveMinor: bigint): CycleRecord => ({
  id: `cycle-${year}`,
  organizationId: 'org-1',
  year,
  submissionDeadline: `${year - 1}-11-30`,
  decisionDeadline: `${year - 1}-12-15`,
  annualCeilingMinor: 1_000_000_000n,
  sharedPoolReserveMinor,
  currency: 'VND',
  priorities: null,
  openedByEmployeeId: 'fin-1',
  openedAt: new Date(`${year - 1}-10-01T00:00:00Z`),
});

const fromPool = (amountMinor: bigint): AdjustmentShape => ({
  kind: 'FROM_SHARED_POOL',
  fromCostCenterId: null,
  toCostCenterId: 'cc-receiver',
  amountMinor,
  transferReason: null,
});

interface RangeTotals {
  varianceMinor?: bigint;
  varianceInReviewMinor?: bigint;
  lotIdleNetMinor?: bigint;
  deviceLotPurchasesMinor?: bigint;
  replacementKeysMinor?: bigint;
}

function build(opts: { today: BusinessDate; ended?: RangeTotals; running?: RangeTotals; seatEstimateMinor?: bigint }) {
  const pick = (from: BusinessDate, until: BusinessDate): RangeTotals =>
    from === `${opts.today.slice(0, 8)}01` && until !== from ? (opts.running ?? {}) : (opts.ended ?? {});

  const invoiceVariancesTotals = jest.fn(({ from, until }: { from: BusinessDate; until: BusinessDate }) => {
    const t = pick(from, until);
    return Promise.resolve({
      varianceMinor: t.varianceMinor ?? 0n,
      varianceInReviewMinor: t.varianceInReviewMinor ?? 0n,
    });
  });
  const poolTotalsInRange = jest.fn((_orgId: string, from: BusinessDate, until: BusinessDate) => {
    const t = pick(from, until);
    return Promise.resolve({
      lotIdleNetMinor: t.lotIdleNetMinor ?? 0n,
      deviceLotPurchasesMinor: t.deviceLotPurchasesMinor ?? 0n,
      replacementKeysMinor: t.replacementKeysMinor ?? 0n,
    });
  });

  const poolFacts = new SharedPoolLineFactsService(
    stub<SharedPoolLineRepo>({
      invoiceVariancesBySubscriptionMonth: jest.fn().mockResolvedValue([]),
      subscriptionIdsWithRunsForMonth: jest.fn().mockResolvedValue([]),
      invoiceVariancesTotals,
      seatMonthTotalsBySubscriptionMonth: jest.fn().mockResolvedValue([]),
      monthlyFigures: jest.fn().mockResolvedValue([]),
    }),
    stub<SubscriptionPeriodApi>({
      getPurchaseFacts: jest.fn().mockResolvedValue([]),
      adjustmentWindowsOf: jest.fn().mockResolvedValue(new Map()),
      linesOfSubscriptions: jest.fn().mockResolvedValue(new Map()),
    }),
    stub<LicensingSeatMonthApi>({
      getSeatsOfMonth: jest.fn().mockResolvedValue([]),
      getNextPeriodQuantities: jest.fn().mockResolvedValue(new Map()),
      getPriorLineTargets: jest.fn().mockResolvedValue([]),
    }),
    stub<OrganizationReadApi>({
      getOrganization: jest.fn().mockResolvedValue({ id: 'org-1' }),
      businessToday: jest.fn().mockResolvedValue(opts.today),
    }),
    stub<SeatLedgerApi>({
      pricesOfMonth: jest.fn().mockResolvedValue(new Map()),
      seatsOnDays: jest.fn().mockResolvedValue(new Map()),
      nextLineQuantities: jest.fn().mockResolvedValue(new Map()),
    }),
    stub<LicenseLotCostService>({ poolTotalsInRange }),
    stub<CatalogApi>({ emergencySeatIntervals: jest.fn().mockResolvedValue([]) }),
  );

  const runningMonth = stub<RunningMonthPoolEstimateService>({
    ofYear: jest.fn((year: number, today: BusinessDate) =>
      Promise.resolve(Number(today.slice(0, 4)) === year ? (opts.seatEstimateMinor ?? 0n) : 0n),
    ),
  });

  const judge = new BudgetAdjustmentJudgeService(
    stub<BudgetFactsRepo>({ sharedPoolDeltaOfYear: jest.fn().mockResolvedValue(0n) }),
    stub<BudgetFactsService>({ costCenterInUse: jest.fn().mockResolvedValue(undefined) }),
    stub<BudgetReviewFiguresService>({}),
    stub<VersionRepo>({
      reference: jest.fn().mockResolvedValue({ id: 'v-1' }),
      inFlight: jest.fn().mockResolvedValue(null),
    }),
    stub<ProposalRepo>({ openOfCostCenters: jest.fn().mockResolvedValue(new Set()) }),
    poolFacts,
    runningMonth,
  );

  return { judge, invoiceVariancesTotals, poolTotalsInRange };
}

async function expectOverPool(
  run: Promise<void>,
  expected: { remainingMinor: bigint; spentMinor: bigint; runningMonthEstimateMinor: bigint },
) {
  let caught: unknown;
  try {
    await run;
  } catch (error) {
    caught = error;
  }
  expect(caught).toBeInstanceOf(BudgetAdjustmentOverPoolRemainingError);
  expect(caught).toMatchObject(expected);
}

describe('BudgetAdjustmentJudgeService — shared-pool running-month booked items (S14)', () => {
  it('VD-S14b deducts running-month replacement keys and in-review invoice variance from pool remaining', async () => {
    const { judge, invoiceVariancesTotals, poolTotalsInRange } = build({
      today: '2026-05-15',
      ended: { varianceMinor: 40_000_000n },
      running: { replacementKeysMinor: 5_000_000n, varianceInReviewMinor: 3_000_000n },
    });
    const cycle = cycleOf(2026, 100_000_000n);

    await expectOverPool(judge.require(TX, cycle, fromPool(52_000_001n), '2026-05-15'), {
      remainingMinor: 52_000_000n,
      spentMinor: 40_000_000n,
      runningMonthEstimateMinor: 8_000_000n,
    });
    await expect(judge.require(TX, cycle, fromPool(52_000_000n), '2026-05-15')).resolves.toBeUndefined();
    expect(invoiceVariancesTotals).toHaveBeenCalledWith(
      { organizationId: 'org-1', from: '2026-05-01', until: '2026-06-01' },
      TX,
    );
    expect(poolTotalsInRange).toHaveBeenCalledWith('org-1', '2026-05-01', '2026-06-01', TX);
  });

  it('VD-S14c preserves negative running-month invoice variance so pool remaining increases', async () => {
    const { judge } = build({
      today: '2026-05-15',
      ended: { varianceMinor: 40_000_000n },
      running: { replacementKeysMinor: 5_000_000n, varianceInReviewMinor: -3_000_000n },
    });
    const cycle = cycleOf(2026, 100_000_000n);

    await expectOverPool(judge.require(TX, cycle, fromPool(58_000_001n), '2026-05-15'), {
      remainingMinor: 58_000_000n,
      spentMinor: 40_000_000n,
      runningMonthEstimateMinor: 2_000_000n,
    });
    await expect(judge.require(TX, cycle, fromPool(58_000_000n), '2026-05-15')).resolves.toBeUndefined();

    // Net-negative running-month variance alone also increases remaining beyond ended-month balance.
    const negativeOnly = build({
      today: '2026-05-15',
      ended: { varianceMinor: 40_000_000n },
      running: { varianceMinor: -3_000_000n },
    });
    await expectOverPool(negativeOnly.judge.require(TX, cycle, fromPool(63_000_001n), '2026-05-15'), {
      remainingMinor: 63_000_000n,
      spentMinor: 40_000_000n,
      runningMonthEstimateMinor: -3_000_000n,
    });
  });

  it('VD-S14e does not deduct running-month booked items for a different budget year', async () => {
    const { judge, invoiceVariancesTotals, poolTotalsInRange } = build({
      today: '2026-05-15',
      running: { deviceLotPurchasesMinor: 50_000_000n, varianceMinor: 5_000_000n },
      seatEstimateMinor: 4_000_000n,
    });
    const nextYearCycle = cycleOf(2027, 60_000_000n);

    await expect(judge.require(TX, nextYearCycle, fromPool(60_000_000n), '2026-05-15')).resolves.toBeUndefined();
    await expectOverPool(judge.require(TX, nextYearCycle, fromPool(60_000_001n), '2026-05-15'), {
      remainingMinor: 60_000_000n,
      spentMinor: 0n,
      runningMonthEstimateMinor: 0n,
    });
    expect(invoiceVariancesTotals).not.toHaveBeenCalled();
    expect(poolTotalsInRange).not.toHaveBeenCalled();
  });

  it('adds running-month seat estimate to all five booked company pool items in December', async () => {
    const { judge, invoiceVariancesTotals, poolTotalsInRange } = build({
      today: '2026-12-15',
      seatEstimateMinor: 1_000_000n,
      running: {
        lotIdleNetMinor: 2_000_000n,
        deviceLotPurchasesMinor: 3_000_000n,
        replacementKeysMinor: 4_000_000n,
        varianceMinor: 5_000_000n,
        varianceInReviewMinor: 6_000_000n,
      },
    });
    const cycle = cycleOf(2026, 50_000_000n);

    await expectOverPool(judge.require(TX, cycle, fromPool(29_000_001n), '2026-12-15'), {
      remainingMinor: 29_000_000n,
      spentMinor: 0n,
      runningMonthEstimateMinor: 21_000_000n,
    });
    expect(invoiceVariancesTotals).toHaveBeenCalledWith(
      { organizationId: 'org-1', from: '2026-12-01', until: '2027-01-01' },
      TX,
    );
    expect(poolTotalsInRange).toHaveBeenCalledWith('org-1', '2026-12-01', '2027-01-01', TX);
  });
});
