import type { SeatLedgerApi } from '../../catalog/public/seat-ledger.api';
import type { SubscriptionPurchaseFacts } from '../../catalog/public/subscription-period.types';
import type { SubscriptionPeriodApi } from '../../catalog/public/subscription-period.api';
import type { LicensingSeatMonthApi } from '../../licensing/public/licensing-seat-month.api';
import type { SeatOfMonth } from '../../licensing/public/licensing-seat-month.types';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { LicenseLotCostService } from './license-lot-cost.service';
import { SharedPoolLineFactsService } from './shared-pool-line-facts.service';
import type { SharedPoolLineRepo } from './shared-pool-line.repo';

const fact: SubscriptionPurchaseFacts = {
  subscriptionId: 'sub-claude',
  planId: 'plan-1',
  responsibleItAdminEmployeeId: 'it-1',
  kind: 'TERM',
  status: 'ACTIVE',
  provisioningType: 'K2',
  commitmentTermMonths: 1,
  billingCycle: 'MONTHLY',
  purchasedQuantity: 10,
  monthlyPriceMinor: 600_000n,
  cycleMonths: 1,
  startDate: '2026-01-01',
  endDate: '2026-12-31',
  endExclusive: '2027-01-01',
  renewalDate: '2026-05-10',
  noticeDeadline: null,
  noticePeriodDays: null,
  autoRenew: true,
  vendorMinimumSeats: 5,
  nextPeriodPurchasedQuantity: null,
};

const seat = (n: number, heldUntil: string | null = null): SeatOfMonth => ({
  assignmentId: `a-${n}`,
  subscriptionId: 'sub-claude',
  planId: 'plan-1',
  employeeId: `emp-${n}`,
  kind: 'PERSONAL',
  owningDepartmentId: null,
  heldFrom: '2026-01-01',
  heldUntil,
  requestId: null,
  previousRequestId: null,
  renewedEnd: null,
});

const build = (
  seats: SeatOfMonth[],
  { ran = false, monthlyPriceMinor = fact.monthlyPriceMinor, today = '2026-05-04' } = {},
) => {
  const allocationsInMonth = jest.fn().mockResolvedValue(new Map());
  const subscriptionIdsWithRunsForMonth = jest.fn().mockResolvedValue(ran ? [fact.subscriptionId] : []);
  const service = new SharedPoolLineFactsService(
    {
      invoiceVariancesBySubscriptionMonth: jest.fn().mockResolvedValue([]),
      subscriptionIdsWithRunsForMonth,
      allocationsInMonth,
      seatMonthTotalsBySubscriptionMonth: jest.fn().mockResolvedValue([]),
      monthlyFigures: jest.fn().mockResolvedValue([]),
    } as unknown as SharedPoolLineRepo,
    {
      getPurchaseFacts: jest.fn().mockResolvedValue([{ ...fact, monthlyPriceMinor }]),
      adjustmentWindowsOf: jest.fn().mockResolvedValue(new Map()),
      linesOfSubscriptions: jest.fn().mockResolvedValue(new Map()),
    } as unknown as SubscriptionPeriodApi,
    {
      getSeatsOfMonth: jest.fn().mockResolvedValue(seats),
      getNextPeriodQuantities: jest.fn().mockResolvedValue(new Map()),
      getPriorLineTargets: jest.fn().mockResolvedValue([]),
    } as unknown as LicensingSeatMonthApi,
    {
      getOrganization: jest.fn().mockResolvedValue({ id: 'org-1' }),
      businessToday: jest.fn().mockResolvedValue(today),
    } as unknown as OrganizationReadApi,
    {
      pricesOfMonth: jest.fn().mockResolvedValue(new Map()),
      seatsOnDays: jest.fn(),
      nextLineQuantities: jest.fn(),
    } as unknown as SeatLedgerApi,
    {} as unknown as LicenseLotCostService,
    { emergencySeatIntervals: jest.fn().mockResolvedValue([]) } as never,
  );

  return { service, allocationsInMonth, subscriptionIdsWithRunsForMonth };
};

describe('SharedPoolLineFactsService: vacancy of a line (budget-lite H4)', () => {
  it('reads the Claude Team example of April: 3 free at month end, 30 days vacant, idle cost 1.5m, 25 %', async () => {
    const seats = [...Array.from({ length: 7 }, (_, i) => seat(i)), seat(7, '2026-04-16')];

    const [line] = await build(seats).service.reviewLinesOfMonth('2026-04-01');

    expect(line).toMatchObject({
      planId: 'plan-1',
      vacantSeatsAtMonthEnd: 3,
      trailingVacantDays: 30,
      vendorMinimumSeats: 5,
      nextAdjustmentOn: '2026-05-10',
      endedSeats: [{ assignmentId: 'a-7', endedOn: '2026-04-16' }],
      idleCostMinor: 1_500_000n,
      ratioPercent: '25.00',
    });
  });

  it('counts a seat held until the first day of the next month as held all month', async () => {
    const seats = Array.from({ length: 10 }, (_, i) => seat(i, '2026-05-01'));

    const [line] = await build(seats).service.reviewLinesOfMonth('2026-04-01');

    expect(line).toMatchObject({ vacantSeatsAtMonthEnd: 0, trailingVacantDays: 0, endedSeats: [] });
  });
});

describe('the unplaced cost of shared-pool seats', () => {
  it('VD-F2b reports zero unplaced cost and reads no allocations before the month is charged', async () => {
    const { service, allocationsInMonth, subscriptionIdsWithRunsForMonth } = build([seat(1)], { today: '2026-12-05' });
    const [line] = await service.linesOfMonth('2026-11-01', fact.subscriptionId);
    expect(subscriptionIdsWithRunsForMonth).toHaveBeenCalledWith('org-1', '2026-11-01', undefined);
    expect(allocationsInMonth).not.toHaveBeenCalled();
    expect(line.unplacedMinor).toBe(0n);
  });

  it('VD-F2e rounds two unplaced days on different rights independently', async () => {
    const { service } = build(
      [
        { ...seat(1, '2026-10-02'), heldFrom: '2026-10-01' },
        { ...seat(2, '2026-10-03'), heldFrom: '2026-10-02' },
      ],
      { ran: true, monthlyPriceMinor: 310_016n, today: '2026-12-05' },
    );
    const [line] = await service.linesOfMonth('2026-10-01', fact.subscriptionId);
    expect(line.unplacedMinor).toBe(20_002n);
  });
});
