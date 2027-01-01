import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { reserveDrawCapOf } from '../../../core/reserve-draw';
import { budgetYearLockKey } from '../../budgets/public/budget-year-lock-key.policy';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { BlockReason, BudgetOutcome, CheckRoute, YearResult } from './budget-check.policy';
import { pendingSpendCondition } from '../carried-over-rows/carried-over-rows.repo';

/**
 * What set a check going: the head sending the request on, the head confirming the reserve, or the approver deciding. The checks made before
 * these rules have other triggers (a plan line moved, a budget version approved, Finance's outcome); they are read, never written now.
 */
export type CheckTrigger = 'SUBMISSION' | 'SPEND_DECISION' | 'RESERVE_CONFIRMATION';

/** What set a check going as it is read: the triggers of before are in the rows that were written then. */
export type RecordedTrigger =
  CheckTrigger | 'PLAN_LINE_MOVED' | 'BUDGET_VERSION_APPROVED' | 'FINANCE_OUTCOME_WHILE_WAITING';

export interface CheckRecord {
  id: string;
  requestId: string;
  number: number;
  trigger: RecordedTrigger;
  route: CheckRoute;
  staleCostEvidence: boolean;
  planLineOverdue: boolean;
  periodClosed: boolean;
  offPlan: boolean;
  /** Null for a check made before the three outcomes: it is read from its code. */
  outcome: BudgetOutcome | null;
  blockReasons: BlockReason[];
  overBaseByMinor: bigint | null;
  overByMinor: bigint | null;
  /** What the check took from the reserve; kept only by a first check, which alone judges the cap of the reserve (budget-lite H2). */
  reserveDrawMinor: bigint | null;
  /** The Cost Center the check read; null for a check made before it was kept. */
  costCenterId: string | null;
  currency: string;
  bindingTotalMinor: bigint;
  years: YearResult[];
  ranByEmployeeId: string | null;
  ranAt: Date;
}

export interface NewCheck {
  organizationId: string;
  requestId: string;
  trigger: CheckTrigger;
  route: CheckRoute;
  staleCostEvidence: boolean;
  outcome: BudgetOutcome;
  blockReasons: readonly BlockReason[];
  overBaseByMinor: bigint | null;
  overByMinor: bigint | null;
  reserveDrawMinor: bigint | null;
  costCenterId: string | null;
  currency: string;
  bindingTotalMinor: bigint;
  years: readonly YearResult[];
  ranByEmployeeId: string | null;
  now: Date;
}

/** What the newest first check of a request that took from the reserve took, with the cap of the reserve it was judged against. */
export interface SubmissionDraw {
  drawMinor: bigint;
  capMinor: bigint;
  currency: string;
}

const WITH_YEARS = { yearResults: { orderBy: { year: 'asc' } } } as const satisfies Prisma.RequestBudgetCheckInclude;
type CheckRow = Prisma.RequestBudgetCheckGetPayload<{ include: typeof WITH_YEARS }>;
type YearRow = CheckRow['yearResults'][number];

const toYear = (row: YearRow): YearResult => ({
  year: row.year,
  costMinor: row.costMinor,
  code: row.code,
  versionId: row.versionId,
  budgetMinor: row.budgetMinor,
  baseMinor: row.baseMinor,
  reserveMinor: row.reserveMinor,
  heldMinor: row.heldMinor,
  spentMinor: row.spentMinor,
  remainingMinor: row.remainingMinor,
  remainingBaseMinor: row.remainingBaseMinor,
  remainingWithReserveMinor: row.remainingWithReserveMinor,
  shareBasisPoints: row.shareBasisPoints,
  pendingMinor: row.pendingMinor,
});

const toRecord = (row: CheckRow): CheckRecord => ({
  id: row.id,
  requestId: row.requestId,
  number: row.number,
  trigger: row.trigger,
  route: row.route,
  staleCostEvidence: row.staleCostEvidence,
  planLineOverdue: row.planLineOverdue,
  periodClosed: row.periodClosed,
  offPlan: row.offPlan,
  outcome: row.outcome,
  blockReasons: row.blockReasons as BlockReason[],
  overBaseByMinor: row.overBaseByMinor,
  overByMinor: row.overByMinor,
  reserveDrawMinor: row.reserveDrawMinor,
  costCenterId: row.costCenterId,
  currency: row.currency,
  bindingTotalMinor: row.bindingTotalMinor,
  years: row.yearResults.map(toYear),
  ranByEmployeeId: row.ranByEmployeeId,
  ranAt: row.ranAt,
});

/** NULL-safe exclusion of earlier same-ticket items awaiting reserve confirmation (`QĐ-117k`(1)). */
const excludeEarlierSameTicket = (scope: { ticketId: string; position: number } | null): Prisma.Sql =>
  scope
    ? Prisma.sql`AND (r.ticket_id IS DISTINCT FROM ${scope.ticketId}::uuid OR r.ticket_position >= ${scope.position}::int)`
    : Prisma.empty;

/** The one writer of `request_budget_checks` and their years, which the database keeps append-only (`INV-05`), and its reads. */
@Injectable()
export class BudgetCheckRepo {
  constructor(private readonly prisma: PrismaService) {}

  async insert(tx: DbTx, input: NewCheck): Promise<CheckRecord> {
    const last = await tx.requestBudgetCheck.aggregate({
      where: { requestId: input.requestId },
      _max: { number: true },
    });
    const row = await tx.requestBudgetCheck.create({
      data: {
        organizationId: input.organizationId,
        requestId: input.requestId,
        number: (last._max.number ?? 0) + 1,
        trigger: input.trigger,
        route: input.route,
        staleCostEvidence: input.staleCostEvidence,
        planLineOverdue: false,
        periodClosed: false,
        offPlan: false,
        outcome: input.outcome,
        blockReasons: [...input.blockReasons],
        overBaseByMinor: input.overBaseByMinor,
        overByMinor: input.overByMinor,
        reserveDrawMinor: input.reserveDrawMinor,
        costCenterId: input.costCenterId,
        currency: input.currency,
        bindingTotalMinor: input.bindingTotalMinor,
        ranByEmployeeId: input.ranByEmployeeId,
        ranAt: input.now,
        yearResults: { create: input.years.map((year) => ({ ...year })) },
      },
      include: WITH_YEARS,
    });

    return toRecord(row);
  }

  async latest(requestId: string, tx?: DbTx): Promise<CheckRecord | null> {
    const row = await (tx ?? this.prisma).requestBudgetCheck.findFirst({
      where: { requestId },
      orderBy: { number: 'desc' },
      include: WITH_YEARS,
    });

    return row ? toRecord(row) : null;
  }

  async findById(id: string, tx?: DbTx): Promise<CheckRecord | null> {
    const row = await (tx ?? this.prisma).requestBudgetCheck.findUnique({ where: { id }, include: WITH_YEARS });

    return row ? toRecord(row) : null;
  }

  /**
   * Takes, until the transaction ends, the lock that serialises everything which reads or writes the budget of this Cost Center in
   * each of these years: the check of a request at its submission and at its decision, and the commitment written on approval, so
   * that two requests of one Cost Center and year are judged one after the other and the second reads what the first now holds. The
   * caller holds the lock of its request first, and the years go in ascending order, the same order every holder of these locks uses.
   */
  async lockBudgetYears(tx: DbTx, costCenterId: string, years: readonly number[]): Promise<void> {
    for (const year of [...new Set(years)].sort((a, b) => a - b)) {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${budgetYearLockKey(costCenterId, year)}, 0))`;
    }
  }

  /** The newest check of each of the requests, in one read. */
  async latestOf(requestIds: readonly string[], tx?: DbTx): Promise<Map<string, CheckRecord>> {
    if (requestIds.length === 0) return new Map();
    const rows = await (tx ?? this.prisma).requestBudgetCheck.findMany({
      where: { requestId: { in: [...requestIds] } },
      orderBy: [{ requestId: 'asc' }, { number: 'desc' }],
      distinct: ['requestId'],
      include: WITH_YEARS,
    });

    return new Map(rows.map((row) => [row.requestId, toRecord(row)]));
  }

  /**
   * What the requests of the Cost Center that wait to be decided as spend cost in the year (`BR-MF1-06f`, RV-10): the one definition of
   * _a request that waits to be decided_, which budgets read through `PendingSpendContributions` (budget views may temporarily show negative
   * remaining when an unconfirmed ticket item precedes a later one under `QĐ-117k`(1)). Requests returned by a spending
   * approver after their latest budget check stop counting immediately (`QĐ-117k`(2)) rather than waiting in branch 2 as `USES_RESERVE`.
   * When judging a budget check via {@link pendingForItem}, `QĐ-117k`(1) exempts unconfirmed (`AWAITING_SPEND_SUBMISSION + USES_RESERVE`)
   * items of the **same ticket** at an earlier `ticket_position`; requests with an open `SPEND_APPROVAL` step, later ticket
   * positions, other tickets, and standalone requests remain counted. `exceptRequestId` is the request that is being checked: it does not
   * wait on itself. `currentYear` is the organization's current fiscal year: any request still waiting from an earlier year is carried into
   * `currentYear` via `GREATEST(y.year, currentYear)` (Q3 = A). Assumption: every budget check produces a single `request_budget_check_years`
   * row (single binding year since `843cf143f`), so `GREATEST` never double-counts; legacy checks predating that change could carry two year
   * rows and would be summed into `currentYear` if still open across a year boundary.
   */
  async pendingFor(
    costCenterId: string,
    year: number,
    exceptRequestId: string | null,
    currentYear: number,
    tx?: DbTx,
  ): Promise<bigint> {
    return (
      (await this.pendingMany([{ costCenterId, year }], currentYear, tx, exceptRequestId)).get(
        `${costCenterId}:${year}`,
      ) ?? 0n
    );
  }

  /** Item-scoped pending spend for budget checks (`QĐ-117k`(1)): ignores earlier unconfirmed items of the same ticket. */
  async pendingForItem(
    costCenterId: string,
    year: number,
    request: { id: string; ticket: { id: string; position: number } | null },
    currentYear: number,
    tx?: DbTx,
  ): Promise<bigint> {
    const scope = request.ticket ? { ticketId: request.ticket.id, position: request.ticket.position } : null;
    return (
      (await this.queryPending([{ costCenterId, year }], tx, request.id, scope, currentYear)).get(
        `${costCenterId}:${year}`,
      ) ?? 0n
    );
  }

  /** The same definition as a single check, grouped for every requested Cost Center and year in one statement. */
  async pendingMany(
    pairs: readonly { costCenterId: string; year: number }[],
    currentYear: number,
    tx?: DbTx,
    exceptRequestId: string | null = null,
  ): Promise<Map<string, bigint>> {
    return this.queryPending(pairs, tx, exceptRequestId, null, currentYear);
  }

  private async queryPending(
    pairs: readonly { costCenterId: string; year: number }[],
    tx: DbTx | undefined,
    exceptRequestId: string | null,
    ticketScope: { ticketId: string; position: number } | null,
    currentYear: number,
  ): Promise<Map<string, bigint>> {
    if (pairs.length === 0) return new Map();
    const wanted = Prisma.join(pairs.map((pair) => Prisma.sql`(${pair.costCenterId}::uuid, ${pair.year}::int)`));
    const excludeEarlier = excludeEarlierSameTicket(ticketScope);
    const rows = await (tx ?? this.prisma).$queryRaw<{ cost_center_id: string; year: number; total: bigint }[]>`
      SELECT COALESCE(latest.cost_center_id, r.cost_center_id) AS cost_center_id,
             GREATEST(y.year, cur.year) AS year,
             SUM(y.cost_minor)::bigint AS total
        FROM access_requests r
        CROSS JOIN (SELECT ${currentYear}::int AS year) cur
        JOIN LATERAL (
          SELECT c.id, c.outcome, c.ran_at, c.cost_center_id
            FROM request_budget_checks c WHERE c.request_id = r.id ORDER BY c.number DESC LIMIT 1
        ) latest ON true
        JOIN request_budget_check_years y ON y.check_id = latest.id
       WHERE (COALESCE(latest.cost_center_id, r.cost_center_id), GREATEST(y.year, cur.year)) IN (${wanted})
         AND (${exceptRequestId}::uuid IS NULL OR r.id <> ${exceptRequestId}::uuid)
         -- A check made before the three outcomes has none; with a spend step still open it waits all the same (review G23-08).
         AND ${pendingSpendCondition(excludeEarlier)}
       GROUP BY COALESCE(latest.cost_center_id, r.cost_center_id), GREATEST(y.year, cur.year)`;

    return new Map(rows.map((row) => [`${row.cost_center_id}:${row.year}`, row.total]));
  }

  /**
   * What the other live items of the ticket cost in the year (SPEC S6, `D31-29`, `D31-33`): passed, pending reserve confirmation, or
   * resubmitting after having passed a first check, regardless of position. `exemptedMinor` is the subset that `pendingForItem` did not
   * subtract from the remaining base (earlier unconfirmed items and resubmitting items).
   */
  async otherTicketItemsCost(
    tx: DbTx,
    input: {
      requestId: string;
      ticketId: string;
      position: number;
      costCenterId: string;
      year: number;
      currentYear: number;
    },
  ): Promise<{ totalMinor: bigint; exemptedMinor: bigint }> {
    const passed = Prisma.sql`
      (r.state IN ('AWAITING_SPEND_DECISION', 'AWAITING_EXECUTION', 'EXECUTING', 'COMPLETED')
       OR (r.state = 'WAITING_CONTROLLED' AND EXISTS (
             SELECT 1 FROM access_request_steps s
              WHERE s.request_id = r.id AND s.kind = 'SPEND_APPROVAL' AND s.state IN ('PENDING', 'WAITING'))))
      AND latest.outcome IN ('WITHIN_BASE', 'USES_RESERVE')`;
    const pending = pendingSpendCondition();
    const pendingAfterSkip = pendingSpendCondition(
      excludeEarlierSameTicket({ ticketId: input.ticketId, position: input.position }),
    );
    const mayResubmit = Prisma.sql`
      r.state IN ('AWAITING_SPEND_SUBMISSION', 'AWAITING_REQUESTER_REVISION')
      AND EXISTS (
        SELECT 1 FROM request_budget_checks c
         WHERE c.request_id = r.id AND c.trigger = 'SUBMISSION' AND c.outcome IN ('WITHIN_BASE', 'USES_RESERVE')
      )`;
    const [row] = await tx.$queryRaw<{ total_minor: bigint; exempted_minor: bigint }[]>`
      SELECT COALESCE(SUM(CASE
               WHEN item.is_passed OR item.is_pending THEN item.checked_cost
               WHEN item.may_resubmit AND item.is_pending IS NOT TRUE THEN item.current_cost
               ELSE 0
             END), 0)::bigint AS total_minor,
             COALESCE(SUM(CASE
               WHEN item.is_pending AND item.is_pending_after_skip IS NOT TRUE THEN item.checked_cost
               WHEN item.may_resubmit AND item.is_pending IS NOT TRUE THEN item.current_cost
               ELSE 0
             END), 0)::bigint AS exempted_minor
        FROM (
          SELECT y.cost_minor AS checked_cost,
                 COALESCE(r.amount_minor, y.cost_minor) AS current_cost,
                 (${passed}) AS is_passed,
                 (${pending}) AS is_pending,
                 (${pendingAfterSkip}) AS is_pending_after_skip,
                 (${mayResubmit}) AS may_resubmit
            FROM access_requests r
            JOIN LATERAL (
              SELECT c.id, c.outcome, c.ran_at, c.cost_center_id
                FROM request_budget_checks c WHERE c.request_id = r.id ORDER BY c.number DESC LIMIT 1
            ) latest ON true
            JOIN request_budget_check_years y ON y.check_id = latest.id
           WHERE r.ticket_id = ${input.ticketId}::uuid AND r.id <> ${input.requestId}::uuid
             AND COALESCE(latest.cost_center_id, r.cost_center_id) = ${input.costCenterId}::uuid
             AND (CASE WHEN r.state IN ('AWAITING_EXECUTION', 'EXECUTING', 'COMPLETED') THEN y.year
                       ELSE GREATEST(y.year, ${input.currentYear}::int) END) = ${input.year}::int
        ) item`;

    return { totalMinor: row?.total_minor ?? 0n, exemptedMinor: row?.exempted_minor ?? 0n };
  }

  /** Whether the request already passed a first check (Owner Q-10 = B): a request sent again after a return is not judged on the cap again. */
  async hasPassedSubmission(tx: DbTx, requestId: string): Promise<boolean> {
    const found = await tx.requestBudgetCheck.findFirst({
      where: { requestId, trigger: 'SUBMISSION', outcome: { in: ['WITHIN_BASE', 'USES_RESERVE'] } },
      select: { id: true },
    });

    return found !== null;
  }

  /** What each request's newest first check that took from the reserve took, with the cap it was judged against; none for the others. */
  async latestSubmissionDraws(requestIds: readonly string[], tx?: DbTx): Promise<Map<string, SubmissionDraw>> {
    if (requestIds.length === 0) return new Map();
    const rows = await (tx ?? this.prisma).requestBudgetCheck.findMany({
      where: { requestId: { in: [...requestIds] }, trigger: 'SUBMISSION', reserveDrawMinor: { not: null } },
      orderBy: [{ requestId: 'asc' }, { number: 'desc' }],
      distinct: ['requestId'],
      include: WITH_YEARS,
    });

    const draws = new Map<string, SubmissionDraw>();
    for (const row of rows) {
      const reserveMinor = row.yearResults[0]?.reserveMinor;
      if (row.reserveDrawMinor === null || reserveMinor === null || reserveMinor === undefined) continue;
      draws.set(row.requestId, {
        drawMinor: row.reserveDrawMinor,
        capMinor: reserveDrawCapOf(reserveMinor),
        currency: row.currency,
      });
    }

    return draws;
  }

  /** One page of the years of a check, oldest year first. */
  async pageYears(checkId: string, skip: number, take: number): Promise<{ items: YearResult[]; total: number }> {
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.requestBudgetCheckYear.findMany({ where: { checkId }, orderBy: { year: 'asc' }, skip, take }),
      this.prisma.requestBudgetCheckYear.count({ where: { checkId } }),
    ]);

    return { items: rows.map(toYear), total };
  }
}
