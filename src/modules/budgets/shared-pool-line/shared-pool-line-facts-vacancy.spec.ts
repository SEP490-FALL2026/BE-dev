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

const build = (seats: SeatOfMonth[]) => {
  const service = new SharedPoolLineFactsService(
    {
      invoiceVariancesBySubscriptionMonth: jest.fn().mockResolvedValue([]),
      subscriptionIdsWithRunsForMonth: jest.fn().mockResolvedValue([]),
      seatMonthTotalsBySubscriptionMonth: jest.fn().mockResolvedValue([]),
      monthlyFigures: jest.fn().mockResolvedValue([]),
    } as unknown as SharedPoolLineRepo,
    {
      getPurchaseFacts: jest.fn().mockResolvedValue([fact]),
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
      businessToday: jest.fn().mockResolvedValue('2026-05-04'),
    } as unknown as OrganizationReadApi,
    {
      pricesOfMonth: jest.fn().mockResolvedValue(new Map()),
      seatsOnDays: jest.fn(),
      nextLineQuantities: jest.fn(),
    } as unknown as SeatLedgerApi,
    {} as unknown as LicenseLotCostService,
    { emergencySeatIntervals: jest.fn().mockResolvedValue([]) } as never,
    { allocationsInMonth: jest.fn().mockResolvedValue(new Map()) } as never,
  );

  return service;
};

describe('SharedPoolLineFactsService: vacancy of a line (budget-lite H4)', () => {
  it('reads the Claude Team example of April: 3 free at month end, 30 days vacant, idle cost 1.5m, 25 %', async () => {
    const seats = [...Array.from({ length: 7 }, (_, i) => seat(i)), seat(7, '2026-04-16')];

    const [line] = await build(seats).reviewLinesOfMonth('2026-04-01');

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

    const [line] = await build(seats).reviewLinesOfMonth('2026-04-01');

    expect(line).toMatchObject({ vacantSeatsAtMonthEnd: 0, trailingVacantDays: 0, endedSeats: [] });
  });
});
