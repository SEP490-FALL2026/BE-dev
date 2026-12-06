import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { CatalogPricingApi } from '../../catalog/public/catalog-pricing.api';
import type { LicensingSeatMonthApi } from '../../licensing/public/licensing-seat-month.api';
import type { SeatInForce } from '../../licensing/public/licensing-seat-month.types';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { NextYearKeptContributions } from '../public/budgets.extension-points';
import type { SharedPoolLineRepo } from '../shared-pool-line/shared-pool-line.repo';
import type { RunningUncommittedRepo } from './running-uncommitted.repo';
import { RunningUncommittedFactsService } from './running-uncommitted-facts.service';

/** The year after (`Y+1`) of the running uncommitted cost as the facts are gathered (redesign W8 B1): the end day of a seat and what a request kept. */

const CC_ENG = 'cc-eng';
const CC_FIN = 'cc-fin';

const seatOf = (over: Partial<SeatInForce> = {}): SeatInForce => ({
  assignmentId: 'asg-1',
  subscriptionId: 'sub-1',
  planId: 'plan-1',
  requestId: null,
  previousRequestId: null,
  renewedEnd: null,
  source: 'BASELINE',
  kind: 'PERSONAL',
  employeeId: 'emp-1',
  owningDepartmentId: null,
  heldFrom: '2026-01-01',
  heldUntil: null,
  expectedEndOn: null,
  ...over,
});

function build() {
  const licensing = {
    getSeatsInForceOn: jest.fn().mockResolvedValue([]),
    getUnrequestedK1SeatsInForceOn: jest.fn().mockResolvedValue([]),
  };
  const periods = {
    linesOfSubscriptions: jest.fn().mockResolvedValue(new Map()),
    getPurchaseFacts: jest.fn().mockResolvedValue([
      {
        subscriptionId: 'sub-1',
        status: 'ACTIVE',
        kind: 'TERM',
        provisioningType: 'K2',
        monthlyPriceMinor: 500_000n,
        startDate: '2026-01-01',
      },
    ]),
  };
  const organizationReads = {
    businessToday: jest.fn().mockResolvedValue('2026-12-01'),
    getOrganization: jest.fn().mockResolvedValue({ id: 'org-1' }),
    getOwningUnits: jest.fn().mockResolvedValue(
      new Map([
        ['emp-1', { departmentId: 'd', costCenter: { id: CC_ENG } }],
        ['emp-2', { departmentId: 'd', costCenter: { id: CC_ENG } }],
      ]),
    ),
    getUnitCostCenterIds: jest.fn().mockResolvedValue(new Map()),
  };
  const commitments = { commitmentsOfRequestsInYear: jest.fn().mockResolvedValue(new Map()) };
  const poolRepo = { subscriptionIdsWithRunsByMonth: jest.fn().mockResolvedValue([]) };
  const kept = { ofSeats: jest.fn().mockResolvedValue(new Map()) };
  const service = new RunningUncommittedFactsService(
    licensing as unknown as LicensingSeatMonthApi,
    periods as unknown as CatalogPricingApi,
    organizationReads as unknown as OrganizationReadApi,
    commitments as unknown as RunningUncommittedRepo,
    poolRepo as unknown as SharedPoolLineRepo,
    kept as unknown as NextYearKeptContributions,
  );

  return { service, licensing, kept, poolRepo };
}

describe('RunningUncommittedFactsService: the year after', () => {
  it('counts a seat with no Request until its expected end: nothing when it ends on 09/12, one month when it ends on 18/01', async () => {
    const { service, licensing } = build();
    licensing.getSeatsInForceOn.mockResolvedValue([
      seatOf({ assignmentId: 'ends-dec', expectedEndOn: '2026-12-09' }),
      seatOf({ assignmentId: 'ends-jan', expectedEndOn: '2027-01-18' }),
    ]);

    const nextYear = await service.ofYear(2027);

    expect(nextYear.get(CC_ENG)).toBe(500_000n);
  });

  it('this year, a seat whose right ends on 09/12 still counts December while the run of December is not made', async () => {
    const { service, licensing, poolRepo } = build();
    licensing.getSeatsInForceOn.mockResolvedValue([seatOf({ expectedEndOn: '2026-12-09' })]);
    poolRepo.subscriptionIdsWithRunsByMonth.mockResolvedValue(
      Array.from({ length: 11 }, (_, index) => ({
        subscriptionId: 'sub-1',
        month: `2026-${String(index + 1).padStart(2, '0')}-01`,
      })),
    );

    const current = await service.ofYear(2026);

    expect(current.get(CC_ENG)).toBe(500_000n);
  });

  it('counts a seat a request asked for by what was kept of it, asked once for the seats of requests with the facts the amount is worked out from', async () => {
    const { service, licensing, kept } = build();
    const tx = { tag: 'caller-tx' } as unknown as DbTx;
    licensing.getSeatsInForceOn.mockResolvedValue([
      seatOf({
        assignmentId: 'a1',
        source: 'REQUEST',
        requestId: 'req-1',
        employeeId: 'emp-1',
        heldUntil: '2027-04-01',
        expectedEndOn: '2027-03-15',
      }),
      seatOf({ assignmentId: 'a2', source: 'REQUEST', requestId: 'req-1', employeeId: 'emp-2' }),
      seatOf({ assignmentId: 'a3' }),
    ]);
    kept.ofSeats.mockResolvedValue(
      new Map([
        ['a1', { costCenterId: CC_FIN, amountMinor: 1_500_000n }],
        ['a2', { costCenterId: CC_FIN, amountMinor: 6_000_000n }],
      ]),
    );

    const nextYear = await service.ofYear(2027, undefined, tx);

    expect(kept.ofSeats).toHaveBeenCalledTimes(1);
    expect(kept.ofSeats).toHaveBeenCalledWith(
      [
        {
          assignmentId: 'a1',
          requestId: 'req-1',
          employeeId: 'emp-1',
          validUntil: '2027-04-01',
          expectedEndOn: '2027-03-15',
        },
        { assignmentId: 'a2', requestId: 'req-1', employeeId: 'emp-2', validUntil: null, expectedEndOn: null },
      ],
      2027,
      tx,
    );
    expect(nextYear.get(CC_FIN)).toBe(7_500_000n);
    expect(nextYear.get(CC_ENG)).toBe(6_000_000n);
  });

  it('does not ask what was kept for the current year', async () => {
    const { service, licensing, kept } = build();
    licensing.getSeatsInForceOn.mockResolvedValue([seatOf({ source: 'REQUEST', requestId: 'req-1' })]);

    await service.ofYear(2026);

    expect(kept.ofSeats).not.toHaveBeenCalled();
  });

  it('N2: counts an unrequested K1 seat until its expected end too (nothing when it ends on 09/12, one month when it ends on 18/01)', async () => {
    const { service, licensing } = build();
    const k1 = (assignmentId: string, expectedEndOn: string) => ({
      assignmentId,
      planId: 'plan-k1',
      source: 'BASELINE',
      kind: 'PERSONAL',
      employeeId: 'emp-1',
      owningDepartmentId: null,
      heldFrom: '2026-01-01',
      heldUntil: null,
      expectedEndOn,
      billingAnchorOn: null,
      referenceMonthlyPriceMinor: 500_000n,
    });
    licensing.getUnrequestedK1SeatsInForceOn.mockResolvedValue([
      k1('k1-dec', '2026-12-09'),
      k1('k1-jan', '2027-01-18'),
    ]);

    const nextYear = await service.ofYear(2027);

    expect(nextYear.get(CC_ENG)).toBe(500_000n);
  });
});
