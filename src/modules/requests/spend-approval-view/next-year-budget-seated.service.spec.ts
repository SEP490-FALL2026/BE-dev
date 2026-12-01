import type { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { DbTx, TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { BudgetFactsRepo } from '../../budgets/budget/budget-facts.repo';
import { BudgetsReadApi } from '../../budgets/public/budgets-read.api';
import { NextYearKeptContributions } from '../../budgets/public/budgets.extension-points';
import { RunningUncommittedFactsService } from '../../budgets/running-uncommitted/running-uncommitted-facts.service';
import type { RunningUncommittedRepo } from '../../budgets/running-uncommitted/running-uncommitted.repo';
import type { SharedPoolLineRepo } from '../../budgets/shared-pool-line/shared-pool-line.repo';
import type { CatalogPricingApi } from '../../catalog/public/catalog-pricing.api';
import type { LicensingSeatMonthApi } from '../../licensing/public/licensing-seat-month.api';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { SpendWireViewService } from '../spend/spend-wire-view.service';
import { NextYearKeptListener } from '../year-start-commitments/next-year-kept.listener';
import { YearStartKeptSeatsService } from '../year-start-commitments/year-start-kept-seats.service';
import { NextYearBudgetRepo } from './next-year-budget.repo';
import { NextYearBudgetService } from './next-year-budget.service';

/**
 * The figure of the year after that the spending approver reads is the figure of the budget table and of the pass of 01/01 (redesign W8 B1-D1): what other
 * requests hold is counted once, seat by seat, by the rule of the pass; the check keeps for itself only the part of a request that is not yet a seat.
 */

const CC = 'cc-1';
const YEAR = 2027;

interface RequestRow {
  id: string;
  type: 'GRANT' | 'GROUP_GRANT';
  state: string;
  costCenterId: string;
  budgetYear: number;
  nextYearAmountMinor: bigint;
  amountCurrency: string;
}
interface LineRow {
  requestId: string;
  employeeId: string;
  lineState: string;
  amountMinor: bigint;
  held: boolean;
  currency: string;
  budgetYear: number;
  request: RequestRow;
}
interface RequestWhere {
  id?: { notIn?: readonly string[] };
  type?: { in?: readonly string[] } | string;
  state?: { in?: readonly string[] } | string;
  costCenterId?: { in?: readonly string[] };
  budgetYear?: number;
  amountCurrency?: string;
}
interface LineWhere {
  budgetYear?: number;
  held?: boolean;
  currency?: string;
  line?: { state?: string };
  request?: RequestWhere;
}

/** The `where` of the repo as the database reads it: a row that does not meet one of its conditions is left out. */
const meets = (row: RequestRow, where: RequestWhere): boolean => {
  const states = typeof where.state === 'string' ? [where.state] : where.state?.in;

  return (
    (where.id?.notIn === undefined || !where.id.notIn.includes(row.id)) &&
    (where.type === undefined ||
      (typeof where.type === 'string' ? where.type === row.type : (where.type.in ?? []).includes(row.type))) &&
    (states === undefined || states.includes(row.state)) &&
    (where.costCenterId?.in === undefined || where.costCenterId.in.includes(row.costCenterId)) &&
    (where.budgetYear === undefined || where.budgetYear === row.budgetYear) &&
    (where.amountCurrency === undefined || where.amountCurrency === row.amountCurrency)
  );
};

/** The reads of the repo over rows kept in memory. */
function prismaOver(requests: RequestRow[], lines: LineRow[]): PrismaService {
  return {
    accessRequest: {
      findMany: jest.fn(({ where }: { where: RequestWhere }) =>
        Promise.resolve(requests.filter((row) => meets(row, where))),
      ),
    },
    accessRequestLineAmount: {
      findMany: jest.fn(({ where }: { where: LineWhere }) =>
        Promise.resolve(
          lines
            .filter(
              (line) =>
                (where.budgetYear === undefined || where.budgetYear === line.budgetYear) &&
                (where.held === undefined || where.held === line.held) &&
                (where.currency === undefined || where.currency === line.currency) &&
                (where.line?.state === undefined || where.line.state === line.lineState) &&
                (where.request === undefined || meets(line.request, where.request)),
            )
            .map((line) => ({
              requestId: line.requestId,
              employeeId: line.employeeId,
              amountMinor: line.amountMinor,
              request: { costCenterId: line.request.costCenterId },
            })),
        ),
      ),
    },
  } as unknown as PrismaService;
}

interface Seat {
  assignmentId: string;
  requestId: string;
  employeeId: string;
  heldUntil?: string | null;
}

/** The service as the app wires it: the real repo, the real reads of the budgets, and the rule of the pass of 01/01 added to them as the requests context does. */
function build(input: {
  requests: RequestRow[];
  lines: LineRow[];
  seats: Seat[];
  candidates: Record<string, unknown>[];
  groupLines: Record<string, Record<string, bigint>>;
}) {
  const organizationReads = {
    businessToday: jest.fn().mockResolvedValue(`${YEAR}-11-15`),
    getOrganization: jest
      .fn()
      .mockResolvedValue({ id: 'org-1', reportingCurrency: 'VND', timeZone: 'Asia/Ho_Chi_Minh' }),
    getOwningUnits: jest
      .fn()
      .mockResolvedValue(
        new Map(
          input.seats.map((seat) => [
            seat.employeeId,
            { departmentId: 'dept-1', costCenter: { id: CC, code: 'CC1', name: 'CC1', status: 'ACTIVE' } },
          ]),
        ),
      ),
    getUnitCostCenterIds: jest.fn().mockResolvedValue(new Map()),
  } as unknown as OrganizationReadApi;
  const contributions = new NextYearKeptContributions();
  const keptRepo = {
    candidatesOfRequests: jest.fn().mockResolvedValue(input.candidates),
    keptNextYearOfLines: jest
      .fn()
      .mockResolvedValue(
        new Map(Object.entries(input.groupLines).map(([id, lines]) => [id, new Map(Object.entries(lines))])),
      ),
    keptPerpetualLines: jest.fn().mockResolvedValue(new Map()),
  };
  const runner = { run: jest.fn(<T>(work: (tx: DbTx) => Promise<T>) => work({} as DbTx)) };
  const kept = new YearStartKeptSeatsService(runner as unknown as TransactionRunner, keptRepo as never);
  new NextYearKeptListener(contributions, kept).onModuleInit();
  const runningFacts = new RunningUncommittedFactsService(
    {
      getSeatsInForceOn: jest.fn().mockResolvedValue(
        input.seats.map((seat) => ({
          assignmentId: seat.assignmentId,
          subscriptionId: 'sub-1',
          planId: 'plan-1',
          requestId: seat.requestId,
          source: 'REQUEST',
          kind: 'PERSONAL',
          employeeId: seat.employeeId,
          owningDepartmentId: null,
          heldFrom: `${YEAR}-11-15`,
          heldUntil: seat.heldUntil ?? null,
          expectedEndOn: null,
        })),
      ),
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
    contributions,
  );
  const factsRepo = {
    yearFacts: jest.fn(),
    approvedOfCostCenters: jest
      .fn()
      .mockResolvedValue(
        new Map([[CC, { versionId: 'v', baseMinor: 30_000_000n, reserveMinor: 0n, currency: 'VND' }]]),
      ),
  } as unknown as BudgetFactsRepo;
  const wireView = {
    formatter: jest.fn().mockResolvedValue((minor: bigint) => ({ amount: minor.toString(), currency: 'VND' })),
  } as unknown as SpendWireViewService;

  return new NextYearBudgetService(
    new NextYearBudgetRepo(prismaOver(input.requests, input.lines)),
    new BudgetsReadApi(factsRepo, runningFacts),
    organizationReads,
    wireView,
  );
}

const probe = {
  requestId: 'req-probe',
  costCenterId: CC,
  budgetYear: YEAR,
  nextYearAmountMinor: 1_000_000n,
  currency: 'VND',
};
const remainingOf = async (service: NextYearBudgetService): Promise<string | undefined> =>
  (await service.of([probe])).get('req-probe')?.remaining?.amount;

const candidate = (over: Record<string, unknown>) => ({
  id: 'req-g',
  type: 'GROUP_GRANT',
  state: 'COMPLETED',
  planId: 'plan-1',
  departmentId: 'dept-1',
  expectedEndDate: null,
  termMonths: null,
  budgetYear: YEAR,
  nextYearAmountMinor: 18_000_000n,
  amountCurrency: 'VND',
  unitPriceMinor: 500_000n,
  monthlyPriceMinor: 500_000n,
  billingCycle: 'MONTHLY',
  costCenterId: CC,
  ...over,
});
const requestRow = (over: Partial<RequestRow>): RequestRow => ({
  id: 'req-g',
  type: 'GROUP_GRANT',
  state: 'COMPLETED',
  costCenterId: CC,
  budgetYear: YEAR,
  nextYearAmountMinor: 18_000_000n,
  amountCurrency: 'VND',
  ...over,
});
const lineOf = (request: RequestRow, employeeId: string, lineState: string): LineRow => ({
  requestId: request.id,
  employeeId,
  lineState,
  amountMinor: 6_000_000n,
  held: false,
  currency: 'VND',
  budgetYear: YEAR + 1,
  request,
});

describe('NextYearBudgetService: what other requests hold is counted by seat, as the budget table and the pass of 01/01 count it (redesign W8 B1-D1)', () => {
  it('Prove-It: a group of 3 for long use at 500.000 a month with one grant failed holds 12.000.000, not the 18.000.000 it was approved for: 30.000.000 - 12.000.000 = 18.000.000 left', async () => {
    const group = requestRow({});
    const service = build({
      requests: [group],
      lines: [lineOf(group, 'p-1', 'COMPLETED'), lineOf(group, 'p-2', 'COMPLETED'), lineOf(group, 'p-3', 'FAILED')],
      seats: [
        { assignmentId: 'a-1', requestId: 'req-g', employeeId: 'p-1' },
        { assignmentId: 'a-2', requestId: 'req-g', employeeId: 'p-2' },
      ],
      candidates: [candidate({})],
      groupLines: { 'req-g': { 'p-1': 6_000_000n, 'p-2': 6_000_000n, 'p-3': 6_000_000n } },
    });

    expect(await remainingOf(service)).toBe('18000000');
  });

  it('a seat that closes inside the year after holds the months to its close (closes 31/03: 3 months = 1.500.000), not the 6.000.000 it was approved for: 28.500.000 left', async () => {
    const single = requestRow({ id: 'req-s', type: 'GRANT', nextYearAmountMinor: 6_000_000n });
    const service = build({
      requests: [single],
      lines: [],
      seats: [{ assignmentId: 'a-1', requestId: 'req-s', employeeId: 'p-1', heldUntil: '2028-04-01' }],
      candidates: [candidate({ id: 'req-s', type: 'GRANT', nextYearAmountMinor: 6_000_000n })],
      groupLines: {},
    });

    expect(await remainingOf(service)).toBe('28500000');
  });

  it('a request approved and not yet granted holds its whole part: a single one waiting for the IT Admin 6.000.000 and the two people of a group whose line is approved 2 × 6.000.000 = 18.000.000, so 12.000.000 left', async () => {
    const waiting = requestRow({
      id: 'req-w',
      type: 'GRANT',
      state: 'AWAITING_EXECUTION',
      nextYearAmountMinor: 6_000_000n,
    });
    const group = requestRow({ id: 'req-gw', state: 'AWAITING_EXECUTION' });
    const service = build({
      requests: [waiting, group],
      lines: [
        lineOf(group, 'p-1', 'APPROVED'),
        lineOf(group, 'p-2', 'APPROVED'),
        lineOf(group, 'p-3', 'SPEND_REJECTED'),
      ],
      seats: [],
      candidates: [],
      groupLines: {},
    });

    expect(await remainingOf(service)).toBe('12000000');
  });

  it('does not count the request that is read among what the others hold, whether it waits for the IT Admin or is not yet a seat', async () => {
    const own = requestRow({
      id: 'req-probe',
      type: 'GRANT',
      state: 'AWAITING_EXECUTION',
      nextYearAmountMinor: 1_000_000n,
    });
    const service = build({ requests: [own], lines: [], seats: [], candidates: [], groupLines: {} });

    expect(await remainingOf(service)).toBe('30000000');
  });
});
