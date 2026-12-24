import { poolPeriodMonthCost, unallocatedMinorOf } from './shared-pool-line.policy';
import { evaluatePeriodCosts, type PeriodCostInput } from './shared-pool-line-cost.policy';

const period = {
  subscriptionId: 'subscription',
  purchasedQuantity: 3,
  monthlyPriceMinor: 310_000n,
  startDate: '2027-01-01',
  endExclusive: '2027-02-01',
};
const rights = Array.from({ length: 2 }, () => ({ heldFrom: '2027-01-01', heldUntil: null }));
const emergency = { heldFrom: '2027-01-10', heldUntil: null, emergencySeat: true as const };

it('VD-10 reserves 22 seat-days and moves their cost from idle seats to emergency seats', () => {
  expect(poolPeriodMonthCost(period, [...rights, emergency], '2027-01-01')).toMatchObject({
    idleSeatDays: 9n,
    idleCostMinor: 90_000n,
    emergencySeatSeatDays: 22n,
    emergencySeatMinor: 220_000n,
  });
});

it('VD-10b preserves total idle and emergency cost across rounding', () => {
  const oneSeat = {
    ...period,
    purchasedQuantity: 1,
    monthlyPriceMinor: 10_001n,
    startDate: '2027-04-01',
    endExclusive: '2027-05-01',
  };
  const halfMonth = { heldFrom: '2027-04-16', heldUntil: null, emergencySeat: true as const };
  const costs = ['line-1', 'line-2'].map((subscriptionId) =>
    poolPeriodMonthCost({ ...oneSeat, subscriptionId }, [halfMonth], '2027-04-01'),
  );
  expect(costs.map(unallocatedMinorOf)).toEqual([10_001n, 10_001n]);
  expect(costs.reduce((total, cost) => total + unallocatedMinorOf(cost), 0n)).toBe(20_002n);
});

it('VD-10d leaves emergency cost unknown when price is absent', () => {
  const cost = poolPeriodMonthCost({ ...period, monthlyPriceMinor: null }, [...rights, emergency], '2027-01-01');
  expect(cost.emergencySeatMinor).toBeNull();
  expect(unallocatedMinorOf(cost)).toBe(0n);
});

it('VD-11 counts the start day and excludes the end day', () => {
  const cost = poolPeriodMonthCost(period, [...rights, { ...emergency, heldUntil: '2027-01-20' }], '2027-01-01');
  expect(cost).toMatchObject({ emergencySeatSeatDays: 10n, emergencySeatMinor: 100_000n });
});

it('VD-10d and VD-46(b) retain unknown emergency cost when one line has unknown capacity', () => {
  const line = {
    id: 'line-1',
    organizationId: 'organization',
    subscriptionId: period.subscriptionId,
    workspaceId: 'workspace',
    planId: 'plan-1',
    monthlyUnitPriceMinor: 310_000n,
    minimumSeats: null,
    ledgerOpenedOn: period.startDate,
    renewedFromLineId: null,
    closedOn: null,
    closedReason: null,
    createdAt: new Date(period.startDate),
    updatedAt: new Date(period.startDate),
  };
  const input: PeriodCostInput = {
    fact: {
      ...period,
      purchasedQuantity: null,
      planId: line.planId,
      responsibleItAdminEmployeeId: null,
      kind: 'TERM',
      status: 'ACTIVE',
      provisioningType: 'K2',
      commitmentTermMonths: 1,
      billingCycle: 'MONTHLY',
      cycleMonths: 1,
      endDate: '2027-01-31',
      renewalDate: null,
      noticeDeadline: null,
      noticePeriodDays: null,
      autoRenew: false,
      vendorMinimumSeats: null,
      nextPeriodPurchasedQuantity: null,
    },
    lines: [line, { ...line, id: 'line-2', planId: 'plan-2', ledgerOpenedOn: null }],
    month: period.startDate,
    seats: [],
    emergencySeatsByLine: new Map([[line.id, [emergency]]]),
    windows: { monthlyDays: 7, annualDays: 30, redAlertDaysAnnual: 7 },
    qNext: null,
    seatsMap: new Map([
      [
        line.id,
        new Map(Array.from({ length: 31 }, (_, i) => [`2027-01-${String(i + 1).padStart(2, '0')}`, 3] as const)),
      ],
    ]),
    monthPrices: new Map(),
    priorTargets: [],
    nextLineQNextMap: new Map(),
  };
  const cost = evaluatePeriodCosts(input);
  expect(cost.emergencySeatMinor).toBeNull();
  expect(cost.flags).toContain('NO_QUANTITY');
  expect(unallocatedMinorOf(cost)).toBe(0n);
});
