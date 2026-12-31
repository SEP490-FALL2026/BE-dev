import { noSettledNextYear } from './year-start-batch-harness';
import type { DbTx, TransactionRunner } from '../../src/infrastructure/database/transaction-runner';
import type { BudgetFactsRepo } from '../../src/modules/budgets/budget/budget-facts.repo';
import { BudgetsReadApi } from '../../src/modules/budgets/public/budgets-read.api';
import { NextYearKeptContributions } from '../../src/modules/budgets/public/budgets.extension-points';
import { RunningUncommittedFactsService } from '../../src/modules/budgets/running-uncommitted/running-uncommitted-facts.service';
import type { RunningUncommittedRepo } from '../../src/modules/budgets/running-uncommitted/running-uncommitted.repo';
import type { SharedPoolLineRepo } from '../../src/modules/budgets/shared-pool-line/shared-pool-line.repo';
import type { CatalogPricingApi } from '../../src/modules/catalog/public/catalog-pricing.api';
import type { GrantedSeatOfRequest } from '../../src/modules/licensing/public/licensing-open-grants.types';
import type { LicensingSeatMonthApi } from '../../src/modules/licensing/public/licensing-seat-month.api';
import type { OrganizationReadApi } from '../../src/modules/organization/public/organization-read.api';
import type { SpendWireViewService } from '../../src/modules/requests/spend/spend-wire-view.service';
import { CarriedOverRowsService } from '../../src/modules/requests/carried-over-rows/carried-over-rows.service';
import { YearStartCarriedOverService } from '../../src/modules/requests/year-start-commitments/year-start-carried-over.service';
import { YearStartCommitmentsBatchService } from '../../src/modules/requests/year-start-commitments/year-start-commitments-batch.service';
import type { YearStartCandidate } from '../../src/modules/requests/year-start-commitments/year-start-commitments.repo';
import { NextYearBudgetService } from '../../src/modules/requests/spend-approval-view/next-year-budget.service';

/**
 * The figure of the year after that the spending approver reads is the figure of the pass of 01/01 (redesign W8 B1-D1, B1-R1): every request approved as spend and
 * not ended holds what the pass would commit for it, seat by seat, whether it waits for the IT Admin, is being carried out, was granted of long use (`K1`) or
 * renews a right whose new record is not in force yet; the running cost adds only the seats nobody asked for. The service is the real one over the real dry run of
 * the pass and the real reads of the budgets, with stand-ins for the tables and the other modules.
 */

export const CC = 'cc-1';
export const YEAR = 2027;
export const NEXT = YEAR + 1;
const DONG_PRICE = {
  kind: 'RECURRING',
  unitPrice: { amountMinor: 500_000n, currency: 'VND' },
  monthlyPriceMinor: 500_000n,
  billingCycle: 'MONTHLY',
};

export interface Person {
  employeeId: string;
  /** The line of a person of a group: its state, and the part of the year after that its approval kept for the person. */
  lineState?: string;
  keptMinor?: bigint;
  /** The seat of the person in the grants of the pass: a task not cancelled; `granted` is whether the seat is in force (task completed). */
  seat?: {
    granted: boolean;
    validUntil?: string | null;
    expectedEndDate?: string;
    laterAssignmentIds?: string[];
  };
}
export interface World {
  id: string;
  type: 'GRANT' | 'GROUP_GRANT' | 'RENEWAL';
  state: 'AWAITING_EXECUTION' | 'EXECUTING' | 'COMPLETED';
  kind?: 'K1' | 'K2';
  nextYearAmountMinor: bigint;
  termMonths?: number | null;
  amountMonths?: number;
  monthlyPriceMinor?: bigint;
  expectedEndDate?: string;
  renewalPreviousEnd?: string;
  /** A single request has one seat (employee null here); a group has its people. */
  people: Person[];
  /** The record that follows the renewed one, for a renewal. */
  renewalRecord?: string;
}

export const single = (over: Partial<World> & { id: string }, seat?: Person['seat'], kept?: bigint): World => ({
  type: 'GRANT',
  state: 'COMPLETED',
  nextYearAmountMinor: kept ?? 0n,
  people: [{ employeeId: `e-${over.id}`, ...(seat ? { seat } : {}) }],
  ...over,
});
export const group = (over: Partial<World> & { id: string }, people: Person[]): World => ({
  type: 'GROUP_GRANT',
  state: 'COMPLETED',
  nextYearAmountMinor: 18_000_000n,
  people,
  ...over,
});
export const person = (employeeId: string, lineState: string, seat?: Person['seat']): Person => ({
  employeeId,
  lineState,
  keptMinor: 6_000_000n,
  ...(seat ? { seat } : {}),
});

function candidateOf(world: World): YearStartCandidate & { costCenterId: string } {
  return {
    id: world.id,
    type: world.type,
    state: world.state,
    planId: world.kind === 'K1' ? 'plan-k1' : 'plan-k2',
    departmentId: 'dept-1',
    expectedEndDate: world.expectedEndDate ?? null,
    termMonths: world.termMonths ?? null,
    amountMonths: world.amountMonths ?? null,
    renewalPreviousEnd: world.renewalPreviousEnd ?? null,
    budgetYear: YEAR,
    nextYearAmountMinor: world.nextYearAmountMinor,
    amountCurrency: 'VND',
    unitPriceMinor: world.monthlyPriceMinor ?? 500_000n,
    monthlyPriceMinor: world.monthlyPriceMinor ?? 500_000n,
    billingCycle: 'MONTHLY',
    costCenterId: CC,
  };
}

/** The service as the app wires it, over a world of requests, the seats they stand for and the seats nobody asked for. */
export function build(input: {
  requests: World[];
  baselineSeats?: { assignmentId: string; heldUntil?: string | null }[];
}) {
  const today = `${YEAR}-11-15`;
  const candidates = input.requests.map(candidateOf);
  const organizationReads = {
    businessToday: jest.fn().mockResolvedValue(today),
    getOrganization: jest
      .fn()
      .mockResolvedValue({ id: 'org-1', reportingCurrency: 'VND', timeZone: 'Asia/Ho_Chi_Minh' }),
    getOwningUnits: jest
      .fn()
      .mockResolvedValue(
        new Map([
          ['e-base', { departmentId: 'dept-1', costCenter: { id: CC, code: 'CC1', name: 'CC1', status: 'ACTIVE' } }],
        ]),
      ),
    getUnitCostCenterIds: jest.fn((ids: string[]) => Promise.resolve(new Map(ids.map((id) => [id, CC])))),
  } as unknown as OrganizationReadApi;

  const heldSeats = input.requests.flatMap((world): GrantedSeatOfRequest[] =>
    world.people.flatMap((one, index) =>
      one.seat === undefined
        ? []
        : [
            {
              requestId: world.id,
              rootAssignmentId: `a-${world.id}-${index}`,
              rootValidFrom: '2026-11-01',
              laterAssignmentIds: one.seat.laterAssignmentIds ?? [],
              assignmentId: `a-${world.id}-${index}`,
              employeeId: one.employeeId,
              planId: world.kind === 'K1' ? 'plan-k1' : 'plan-k2',
              owningDepartmentId: 'dept-1',
              expectedEndDate: one.seat.expectedEndDate ?? null,
              validUntil: one.seat.validUntil ?? null,
            },
          ],
    ),
  );
  const repo = {
    readBatch: jest.fn().mockResolvedValueOnce(candidates).mockResolvedValue([]),
    candidatesOfRequests: jest.fn((_tx: unknown, ids: string[]) =>
      Promise.resolve(candidates.filter((candidate) => ids.includes(candidate.id))),
    ),
    unclaimedSeats: jest.fn((_tx: unknown, rows: YearStartCandidate[]) => {
      const seats = new Map<string, { expectedEndDate: null; employeeId: string | null }[]>();
      for (const row of rows) {
        const world = input.requests.find((one) => one.id === row.id);
        if (world === undefined) continue;
        if (row.type === 'GROUP_GRANT') {
          const waiting = world.people.filter((one) => one.lineState === 'APPROVED');
          if (waiting.length > 0)
            seats.set(
              row.id,
              waiting.map((one) => ({ expectedEndDate: null, employeeId: one.employeeId })),
            );
        } else if (row.state === 'AWAITING_EXECUTION') {
          seats.set(row.id, [{ expectedEndDate: null, employeeId: null }]);
        }
      }
      return Promise.resolve(seats);
    }),
    keptNextYearOfLines: jest.fn(() =>
      Promise.resolve(
        new Map(
          input.requests
            .filter((world) => world.type === 'GROUP_GRANT')
            .map((world) => [
              world.id,
              new Map(world.people.map((one) => [one.employeeId, one.keptMinor ?? 0n] as [string, bigint])),
            ]),
        ),
      ),
    ),
    keptPerpetualLines: jest.fn().mockResolvedValue(new Map()),
    foreignKeptNextYearOfLines: jest.fn().mockResolvedValue([]),
    renewalSuccessors: jest.fn(() =>
      Promise.resolve(
        input.requests.flatMap((world) =>
          world.renewalRecord ? [{ requestId: world.id, assignmentId: world.renewalRecord }] : [],
        ),
      ),
    ),
    renewalsThatBegan: jest
      .fn()
      .mockResolvedValue(
        new Map(
          input.requests.flatMap((world) =>
            world.renewalRecord && world.renewalPreviousEnd
              ? [[world.renewalRecord, { requestId: world.id, previousExpectedEndDate: world.renewalPreviousEnd }]]
              : [],
          ),
        ),
      ),
  };
  const batches = new YearStartCommitmentsBatchService(
    repo as never,
    { listRequestsHoldingYear: jest.fn().mockResolvedValue(new Set()) } as never,
    {
      getPlanRevocationInfo: jest.fn().mockResolvedValue([
        { planId: 'plan-k1', provisioningType: 'K1' },
        { planId: 'plan-k2', provisioningType: 'K2' },
      ]),
      getPlanPrice: jest.fn().mockResolvedValue(DONG_PRICE),
    } as never,
    { listHeldSeatsOfRequests: jest.fn().mockResolvedValue(heldSeats) } as never,
    organizationReads,
    { record: jest.fn() } as never,
    { confirmedCrossCheckRequests: jest.fn() } as never,
    noSettledNextYear,
  );
  const runner = { run: jest.fn(<T>(work: (tx: DbTx) => Promise<T>) => work({} as DbTx)) };
  const rowsService = new CarriedOverRowsService(
    runner as unknown as TransactionRunner,
    {
      findPendingNextYear: jest.fn().mockResolvedValue([]),
    },
    organizationReads,
    { getPlanSummaries: jest.fn().mockResolvedValue([]) } as never,
  );
  const carried = new YearStartCarriedOverService(
    runner as unknown as TransactionRunner,
    repo as never,
    batches,
    organizationReads,
    rowsService,
    { holdsForYear: jest.fn().mockResolvedValue([]) } as never,
    { endedGrantBeneficiaries: jest.fn().mockResolvedValue([]) } as never,
    { appliedFrom: jest.fn().mockResolvedValue([]) } as never,
  );

  // The seats in force: the ones the grants completed, and the ones nobody asked for.
  const inForce = [
    ...input.requests.flatMap((world) =>
      world.people.flatMap((one, index) =>
        one.seat?.granted
          ? [
              {
                assignmentId: `a-${world.id}-${index}`,
                subscriptionId: 'sub-1',
                planId: world.kind === 'K1' ? 'plan-k1' : 'plan-k2',
                requestId: world.id,
                source: 'REQUEST',
                kind: 'PERSONAL',
                employeeId: one.employeeId,
                owningDepartmentId: null,
                heldFrom: today,
                heldUntil: one.seat.validUntil ?? null,
                expectedEndOn: null,
              },
            ]
          : [],
      ),
    ),
    ...(input.baselineSeats ?? []).map((seat) => ({
      assignmentId: seat.assignmentId,
      subscriptionId: 'sub-1',
      planId: 'plan-k2',
      requestId: null,
      source: 'BASELINE',
      kind: 'PERSONAL',
      employeeId: 'e-base',
      owningDepartmentId: null,
      heldFrom: `${YEAR}-01-01`,
      heldUntil: seat.heldUntil ?? null,
      expectedEndOn: null,
    })),
  ];
  const runningFacts = new RunningUncommittedFactsService(
    {
      getSeatsInForceOn: jest.fn().mockResolvedValue(inForce),
      getUnrequestedK1SeatsInForceOn: jest.fn().mockResolvedValue([]),
    } as unknown as LicensingSeatMonthApi,
    {
      linesOfSubscriptions: jest.fn().mockResolvedValue(new Map()),
      getPurchaseFacts: jest.fn().mockResolvedValue([
        {
          subscriptionId: 'sub-1',
          status: 'ACTIVE',
          kind: 'TERM',
          provisioningType: 'K2',
          monthlyPriceMinor: 500_000n,
          startDate: `${YEAR}-01-01`,
        },
      ]),
    } as unknown as CatalogPricingApi,
    organizationReads,
    { commitmentsOfRequestsInYear: jest.fn().mockResolvedValue(new Map()) } as unknown as RunningUncommittedRepo,
    { subscriptionIdsWithRunsByMonth: jest.fn().mockResolvedValue([]) } as unknown as SharedPoolLineRepo,
    new NextYearKeptContributions(),
  );
  const factsRepo = {
    yearFacts: jest.fn(),
    cycleCeilingOf: jest.fn().mockResolvedValue(null),
    approvedOfCostCenters: jest
      .fn()
      .mockResolvedValue(
        new Map([[CC, { versionId: 'v', baseMinor: 30_000_000n, reserveMinor: 0n, currency: 'VND' }]]),
      ),
  } as unknown as BudgetFactsRepo;
  const wireView = {
    formatter: jest.fn().mockResolvedValue((minor: bigint) => ({ amount: minor.toString(), currency: 'VND' })),
  } as unknown as SpendWireViewService;

  return new NextYearBudgetService(carried, new BudgetsReadApi(factsRepo, runningFacts), organizationReads, wireView);
}

export const probe = {
  requestId: 'req-probe',
  costCenterId: CC,
  budgetYear: YEAR,
  nextYearAmountMinor: 1_000_000n,
  currency: 'VND',
};
export const figuresOf = (service: NextYearBudgetService, subject = probe) =>
  service.of([subject]).then((figures) => figures.get(subject.requestId));
export const remainingOf = async (service: NextYearBudgetService): Promise<string | undefined> =>
  (await figuresOf(service))?.remaining?.amount;
export const asSubject = (id: string, nextYearAmountMinor: bigint) => ({
  ...probe,
  requestId: id,
  nextYearAmountMinor,
});
