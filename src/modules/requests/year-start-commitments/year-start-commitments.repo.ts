import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client';
import { fromDateColumn, type BusinessDate } from '../../../core/business-date';
import { DONG } from '../../../core/money/money';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { BillingCycleCode } from '../access-request/access-request.types';
import { YEAR_START_REQUEST_STATES, isStalePerpetualGroup } from './year-start-commitments.policy';

/** A request the pass may commit for, as it stands now (its row is locked until the transaction ends). */
export interface YearStartCandidate {
  id: string;
  type: 'GRANT' | 'SERVICE_ACCOUNT' | 'GROUP_GRANT' | 'RENEWAL';
  state: (typeof YEAR_START_REQUEST_STATES)[number];
  planId: string;
  departmentId: string;
  /** The day the right the request is for ends, when it names one (a single request; a group names it for each person). */
  expectedEndDate: BusinessDate | null;
  /** The months of use the request asked for (`QĐ-111i`); null for a right with no end, a purchase, or a request of an older release. */
  termMonths: number | null;
  amountMonths?: number | null;
  renewalPreviousEnd?: BusinessDate | null;
  /** The year the approval worked the amount out for, and what it kept of the year after (`QĐ-111k`): null when it kept nothing. */
  budgetYear: number | null;
  nextYearAmountMinor: bigint | null;
  /** The currency the approval worked its amounts out in: a request approved before the prices were all in dong may still have another (`QĐ-111an`). */
  amountCurrency: string | null;
  /** The price of a seat per billing period the approval worked out at, in that currency (`unit_price_minor`, `billing_cycle` of the request). */
  unitPriceMinor: bigint | null;
  monthlyPriceMinor?: bigint | null;
  billingCycle: BillingCycleCode | null;
}

/** A number the approval of a person of a group kept of a year in a currency other than dong. */
export interface ForeignKeptLine {
  requestId: string;
  employeeId: string;
  currency: string;
  amountMinor: bigint;
}

export interface AppliedRenewal {
  requestId: string;
  previousExpectedEndDate: BusinessDate;
}

interface CandidateRow {
  id: string;
  type: YearStartCandidate['type'];
  state: YearStartCandidate['state'];
  plan_id: string;
  department_id: string;
  expected_end_date: Date | null;
  term_months: number | null;
  amount_months: number | null;
  renewal_previous_end: Date | null;
  budget_year: number | null;
  next_year_amount_minor: bigint | null;
  amount_currency: string | null;
  unit_price_minor: bigint | null;
  monthly_price_minor: bigint | null;
  billing_cycle: BillingCycleCode | null;
}

/**
 * The reads and writes of the pass of 01/01 on the requests side: the mark of the pass (`year_start_commitment_runs`) and the requests it may
 * commit for. It is the only code that writes the mark. The requests it reads are locked `FOR UPDATE` in order of id, the first lock of the
 * order of this context (the request, then the year, `budgets.extension-points.ts`), so a request that is withdrawn, refused or granted at
 * the same moment is either read in its new state or waits for the pass.
 */
@Injectable()
export class YearStartCommitmentsRepo {
  /**
   * Takes the lock of the pass of the organization and the year until the transaction ends, if nobody holds it: false when another
   * instance is in a step of the same pass, which this one then leaves to it. It is the first lock of every step of the pass.
   */
  async tryLockPass(tx: DbTx, organizationId: string, year: number): Promise<boolean> {
    const key = `year-start-commitments:${organizationId}:${year}`;
    const rows = await tx.$queryRaw<Array<{ locked: boolean }>>`
      SELECT pg_try_advisory_xact_lock(hashtextextended(${key}, 0)) AS "locked"`;

    return rows[0]?.locked === true;
  }

  /** The mark of the pass of the year: null when none was begun, else whether it is complete and the last request it went through. */
  async findRun(
    tx: DbTx,
    organizationId: string,
    year: number,
  ): Promise<{ completed: boolean; resumeAfterId: string | null } | null> {
    const row = await tx.yearStartCommitmentRun.findUnique({
      where: { organizationId_year: { organizationId, year } },
      select: { completedAt: true, resumeAfterId: true },
    });

    return row ? { completed: row.completedAt !== null, resumeAfterId: row.resumeAfterId } : null;
  }

  /** The years before `year` the organization has a mark of, newest first: one that has none is new, and a gap is a year no pass was made for. */
  async earlierRunYears(tx: DbTx, organizationId: string, year: number): Promise<number[]> {
    const rows = await tx.yearStartCommitmentRun.findMany({
      where: { organizationId, year: { lt: year } },
      select: { year: true },
      orderBy: { year: 'desc' },
    });

    return rows.map((row) => row.year);
  }

  /** When the first request of the organization was sent: null when it has sent none. */
  async firstRequestAt(tx: DbTx, organizationId: string): Promise<Date | null> {
    const first = await tx.accessRequest.findFirst({
      where: { organizationId, submittedAt: { not: null } },
      select: { submittedAt: true },
      orderBy: { submittedAt: 'asc' },
    });

    return first?.submittedAt ?? null;
  }

  /** Marks the year done with nothing made, for an organization that has no earlier pass and no request of an earlier year. */
  async markBaseline(tx: DbTx, organizationId: string, year: number, now: Date): Promise<void> {
    await tx.$executeRaw`
      INSERT INTO "year_start_commitment_runs" ("organization_id", "year", "started_at", "completed_at", "run_count")
      VALUES (${organizationId}::uuid, ${year}, ${now}, ${now}, 1)
      ON CONFLICT ("organization_id", "year") DO NOTHING`;
  }

  /**
   * Begins a pass: makes the mark, or counts another pass on a mark that is still open. Returns false when the mark is complete already (a pass
   * that finished while this one was deciding to begin), in which case nothing is to be done.
   */
  async begin(tx: DbTx, organizationId: string, year: number, now: Date): Promise<boolean> {
    const rows = await tx.$queryRaw<Array<{ run_count: number }>>`
      INSERT INTO "year_start_commitment_runs" ("organization_id", "year", "started_at")
      VALUES (${organizationId}::uuid, ${year}, ${now})
      ON CONFLICT ("organization_id", "year")
      DO UPDATE SET "run_count" = "year_start_commitment_runs"."run_count" + 1
      WHERE "year_start_commitment_runs"."completed_at" IS NULL
      RETURNING "run_count"`;

    return rows.length > 0;
  }

  /**
   * Records, in the transaction of a batch, the last request the batch went through and what it made and left out: the next batch, of this
   * pass or of one after a failure, begins after it, so no request is judged twice and the counts are those of the whole year.
   */
  async advance(
    tx: DbTx,
    input: { organizationId: string; year: number; lastId: string; created: number; skipped: number },
  ): Promise<void> {
    await tx.$executeRaw`
      UPDATE "year_start_commitment_runs"
         SET "resume_after_id" = ${input.lastId}::uuid,
             "created_count" = "created_count" + ${input.created},
             "skipped_count" = "skipped_count" + ${input.skipped}
       WHERE "organization_id" = ${input.organizationId}::uuid AND "year" = ${input.year} AND "completed_at" IS NULL`;
  }

  /** Completes the mark, once. Returns the passes counted and what the whole year made and left out, or null when it was complete already. */
  async complete(
    tx: DbTx,
    input: { organizationId: string; year: number; now: Date },
  ): Promise<{ runCount: number; created: number; skipped: number } | null> {
    const rows = await tx.$queryRaw<Array<{ run_count: number; created_count: number; skipped_count: number }>>`
      UPDATE "year_start_commitment_runs"
         SET "completed_at" = ${input.now}
       WHERE "organization_id" = ${input.organizationId}::uuid AND "year" = ${input.year} AND "completed_at" IS NULL
      RETURNING "run_count", "created_count", "skipped_count"`;
    const [row] = rows;

    return row ? { runCount: row.run_count, created: row.created_count, skipped: row.skipped_count } : null;
  }

  /**
   * The next requests after `afterId`, in order of id, that could hold a commitment on 01/01 — a paid request (one person, a service account,
   * a group, or the renewal of a right, whose approval made the record that follows the old one) that was approved as spend and is neither
   * refused, withdrawn, failed nor cancelled — with their rows locked. Which of them are paid, of which kind of provisioning and with what seats
   * is for the caller to judge.
   */
  lockBatch(tx: DbTx, organizationId: string, afterId: string | null, limit: number): Promise<YearStartCandidate[]> {
    return this.batchAfter(tx, organizationId, afterId, limit, Prisma.sql`FOR UPDATE OF r`);
  }

  /**
   * The same requests as `lockBatch`, read as they stand and locked by nobody: for the caller that only works out what the pass would commit
   * (`QĐ-111ac`, what a Cost Center carries into the year) and writes nothing, so it neither waits for a request that is being decided nor
   * keeps one from being decided.
   */
  readBatch(tx: DbTx, organizationId: string, afterId: string | null, limit: number): Promise<YearStartCandidate[]> {
    return this.batchAfter(tx, organizationId, afterId, limit, Prisma.empty);
  }

  private async batchAfter(
    tx: DbTx,
    organizationId: string,
    afterId: string | null,
    limit: number,
    lock: Prisma.Sql,
  ): Promise<YearStartCandidate[]> {
    const after = afterId === null ? Prisma.empty : Prisma.sql`AND r."id" > ${afterId}::uuid`;
    const rows = await tx.$queryRaw<CandidateRow[]>`
      SELECT r."id", r."type"::text AS "type", r."state"::text AS "state", r."plan_id", r."department_id", r."expected_end_date",
             r."term_months", r."amount_months", r."budget_year", r."next_year_amount_minor", r."amount_currency", r."unit_price_minor",
             (SELECT rr."previous_expected_end_date" FROM "access_request_renewals" rr WHERE rr."request_id" = r."id") AS "renewal_previous_end",
             r."monthly_price_minor", r."billing_cycle"::text AS "billing_cycle"
        FROM "access_requests" r
       WHERE r."organization_id" = ${organizationId}::uuid
         AND r."type" IN ('GRANT', 'SERVICE_ACCOUNT', 'GROUP_GRANT', 'RENEWAL')
         AND r."branch" IN ('PAID_IN_CATALOG', 'NEW_SOFTWARE')
         AND r."state"::text IN (${Prisma.join([...YEAR_START_REQUEST_STATES])})
         AND r."plan_id" IS NOT NULL ${after}
       ORDER BY r."id"
       LIMIT ${limit}
       ${lock}`;

    return rows.map((row) => ({
      id: row.id,
      type: row.type,
      state: row.state,
      planId: row.plan_id,
      departmentId: row.department_id,
      expectedEndDate: row.expected_end_date ? fromDateColumn(row.expected_end_date) : null,
      termMonths: row.term_months,
      amountMonths: row.amount_months,
      renewalPreviousEnd: row.renewal_previous_end ? fromDateColumn(row.renewal_previous_end) : null,
      budgetYear: row.budget_year,
      nextYearAmountMinor: row.next_year_amount_minor,
      amountCurrency: row.amount_currency,
      unitPriceMinor: row.unit_price_minor,
      monthlyPriceMinor: row.amount_currency === DONG ? row.monthly_price_minor : null,
      billingCycle: row.billing_cycle,
    }));
  }

  /**
   * These requests as the pass would judge them, with the Cost Center each was approved in, read as they stand and locked by nobody: the paid ones
   * approved as spend and not ended (the same rows `batchAfter` reads). A request that is not one is not in the answer.
   */
  async candidatesOfRequests(
    tx: DbTx,
    requestIds: readonly string[],
  ): Promise<(YearStartCandidate & { costCenterId: string | null })[]> {
    if (requestIds.length === 0) return [];
    const rows = await tx.accessRequest.findMany({
      where: {
        id: { in: [...new Set(requestIds)] },
        type: { in: ['GRANT', 'SERVICE_ACCOUNT', 'GROUP_GRANT', 'RENEWAL'] },
        branch: { in: ['PAID_IN_CATALOG', 'NEW_SOFTWARE'] },
        state: { in: [...YEAR_START_REQUEST_STATES] },
        planId: { not: null },
      },
      select: {
        id: true,
        type: true,
        state: true,
        planId: true,
        departmentId: true,
        expectedEndDate: true,
        termMonths: true,
        amountMonths: true,
        renewal: { select: { previousExpectedEndDate: true } },
        budgetYear: true,
        nextYearAmountMinor: true,
        amountCurrency: true,
        unitPriceMinor: true,
        monthlyPriceMinor: true,
        billingCycle: true,
        costCenterId: true,
      },
    });

    return rows.flatMap((row) =>
      row.planId === null
        ? []
        : [
            {
              id: row.id,
              type: row.type,
              state: row.state as YearStartCandidate['state'],
              planId: row.planId,
              departmentId: row.departmentId,
              expectedEndDate: row.expectedEndDate ? fromDateColumn(row.expectedEndDate) : null,
              termMonths: row.termMonths,
              amountMonths: row.amountMonths,
              renewalPreviousEnd: row.renewal ? fromDateColumn(row.renewal.previousExpectedEndDate) : null,
              budgetYear: row.budgetYear,
              nextYearAmountMinor: row.nextYearAmountMinor,
              amountCurrency: row.amountCurrency,
              unitPriceMinor: row.unitPriceMinor,
              monthlyPriceMinor: row.amountCurrency === DONG ? row.monthlyPriceMinor : null,
              billingCycle: row.billingCycle,
              costCenterId: row.costCenterId,
            },
          ],
    );
  }

  /**
   * The seats of the candidates that nobody has been given yet: the one person of a request that waits for the IT Admin, and the people of a
   * group whose line is approved as spend and not yet carried out. Each is a seat the company will pay for once granted, so it counts on 01/01
   * as one that runs (`BR-MF1-09e`). A request that is being carried out or is done has its seats in the grants, not here. A renewal approved
   * whose extension the IT Admin has not completed yet (`AWAITING_EXECUTION`, no record follows the renewed one) is approved and not granted
   * the same way, to its new end (RV-03, `BR-MF1-08d`); once extended, its seat is the record that follows (`renewalSuccessors`).
   */
  async unclaimedSeats(
    tx: DbTx,
    candidates: readonly YearStartCandidate[],
  ): Promise<Map<string, { expectedEndDate: BusinessDate | null; employeeId: string | null }[]>> {
    const seats = new Map<string, { expectedEndDate: BusinessDate | null; employeeId: string | null }[]>();
    const add = (requestId: string, expectedEndDate: BusinessDate | null, employeeId: string | null): void => {
      seats.set(requestId, [...(seats.get(requestId) ?? []), { expectedEndDate, employeeId }]);
    };
    for (const candidate of candidates) {
      const single = candidate.type === 'GRANT' || candidate.type === 'SERVICE_ACCOUNT' || candidate.type === 'RENEWAL';
      if (single && candidate.state === 'AWAITING_EXECUTION') {
        add(candidate.id, candidate.expectedEndDate, null);
      }
    }
    const groupIds = candidates
      .filter((candidate) => candidate.type === 'GROUP_GRANT')
      .map((candidate) => candidate.id);
    if (groupIds.length > 0) {
      const lines = await tx.accessRequestLine.findMany({
        where: { requestId: { in: groupIds }, state: 'APPROVED' },
        select: { requestId: true, employeeId: true, expectedEndDate: true },
        orderBy: [{ requestId: 'asc' }, { employeeId: 'asc' }],
      });
      for (const line of lines) {
        add(line.requestId, line.expectedEndDate ? fromDateColumn(line.expectedEndDate) : null, line.employeeId);
      }
    }

    return seats;
  }

  /**
   * What the approval kept of the year `year` for each person of these requests for a group (`QĐ-111k`, M-13): the rows of
   * `access_request_line_amounts` that no commitment holds, by request and person, in dong only (`QĐ-111an`: a number kept in another currency is
   * never read as dong, see `foreignKeptNextYearOfLines`). A person who has none kept nothing.
   */
  async keptNextYearOfLines(
    tx: DbTx,
    requestIds: readonly string[],
    year: number,
  ): Promise<Map<string, Map<string, bigint>>> {
    const kept = new Map<string, Map<string, bigint>>();
    if (requestIds.length === 0) return kept;
    const rows = await tx.accessRequestLineAmount.findMany({
      where: { requestId: { in: [...requestIds] }, budgetYear: year, held: false, currency: DONG },
      select: { requestId: true, employeeId: true, amountMinor: true },
      orderBy: [{ requestId: 'asc' }, { employeeId: 'asc' }],
    });
    for (const row of rows) {
      const ofRequest = kept.get(row.requestId) ?? new Map<string, bigint>();
      ofRequest.set(row.employeeId, row.amountMinor);
      kept.set(row.requestId, ofRequest);
    }

    return kept;
  }

  /**
   * Unheld approval amounts of group lines approved earlier than the prior year for non-term-limited requests in dong.
   */
  async keptPerpetualLines(
    tx: DbTx,
    requestIds: readonly string[],
    beforeYear: number,
  ): Promise<Map<string, Map<string, bigint>>> {
    const kept = new Map<string, Map<string, bigint>>();
    if (requestIds.length === 0) return kept;
    const rows = await tx.accessRequestLineAmount.findMany({
      where: { requestId: { in: [...requestIds] }, budgetYear: { lt: beforeYear }, held: false, currency: DONG },
      select: { requestId: true, employeeId: true, amountMinor: true },
      orderBy: [{ requestId: 'asc' }, { employeeId: 'asc' }, { budgetYear: 'desc' }],
    });
    for (const row of rows) {
      const ofRequest = kept.get(row.requestId) ?? new Map<string, bigint>();
      if (!ofRequest.has(row.employeeId)) ofRequest.set(row.employeeId, row.amountMinor);
      kept.set(row.requestId, ofRequest);
    }

    return kept;
  }

  /**
   * The numbers the approval kept of the year `year` for the people of these requests for a group in a currency other than dong (a request approved
   * before the prices were all in dong): the pass does not read them, and says which it left (`BUDGET_COMMITMENT.YEAR_START_SAVED_AMOUNT_IGNORED`).
   */
  async foreignKeptNextYearOfLines(tx: DbTx, requestIds: readonly string[], year: number): Promise<ForeignKeptLine[]> {
    if (requestIds.length === 0) return [];

    return tx.accessRequestLineAmount.findMany({
      where: { requestId: { in: [...requestIds] }, budgetYear: year, held: false, currency: { not: DONG } },
      select: { requestId: true, employeeId: true, amountMinor: true, currency: true },
      orderBy: [{ requestId: 'asc' }, { employeeId: 'asc' }],
    });
  }

  /** Foreign-currency unheld approval amounts for non-term-limited group requests approved before the prior year. */
  async foreignKeptPerpetualLines(
    tx: DbTx,
    requestIds: readonly string[],
    beforeYear: number,
  ): Promise<ForeignKeptLine[]> {
    if (requestIds.length === 0) return [];

    return tx.accessRequestLineAmount.findMany({
      where: {
        requestId: { in: [...requestIds] },
        budgetYear: { lt: beforeYear },
        held: false,
        currency: { not: DONG },
      },
      select: { requestId: true, employeeId: true, amountMinor: true, currency: true },
      orderBy: [{ requestId: 'asc' }, { employeeId: 'asc' }],
    });
  }

  /** The record that follows the renewed one, for each of these renewals that was applied: the seat the renewal stands for. */
  async renewalSuccessors(
    tx: DbTx,
    candidates: readonly YearStartCandidate[],
  ): Promise<{ requestId: string; assignmentId: string }[]> {
    const ids = candidates.filter((candidate) => candidate.type === 'RENEWAL').map((candidate) => candidate.id);
    if (ids.length === 0) return [];
    const rows = await tx.accessRequestRenewal.findMany({
      where: { requestId: { in: ids }, successorAssignmentId: { not: null } },
      select: { requestId: true, successorAssignmentId: true },
      orderBy: { requestId: 'asc' },
    });

    return rows.flatMap((row) =>
      row.successorAssignmentId === null ? [] : [{ requestId: row.requestId, assignmentId: row.successorAssignmentId }],
    );
  }

  /**
   * Which of these records a renewal began, and the renewal, for the renewals that still stand (approved as spend and not ended): the
   * request that extended a right is the one whose commitment holds it from then on.
   */
  async renewalsThatBegan(tx: DbTx, assignmentIds: readonly string[]): Promise<Map<string, AppliedRenewal>> {
    if (assignmentIds.length === 0) return new Map();
    const rows = await tx.accessRequestRenewal.findMany({
      where: {
        successorAssignmentId: { in: [...new Set(assignmentIds)] },
        request: { state: { in: [...YEAR_START_REQUEST_STATES] } },
      },
      select: { requestId: true, successorAssignmentId: true, previousExpectedEndDate: true },
    });
    const began = new Map<string, AppliedRenewal>();
    for (const row of rows) {
      if (row.successorAssignmentId === null) continue;
      began.set(row.successorAssignmentId, {
        requestId: row.requestId,
        previousExpectedEndDate: fromDateColumn(row.previousExpectedEndDate),
      });
    }

    return began;
  }

  /** Confirmed budget invoice ids grouped by `requestId`, for K1 annual 01/01 allocation application. */
  async confirmedInvoiceIdsByRequests(tx: DbTx, requestIds: readonly string[]): Promise<Map<string, string[]>> {
    if (requestIds.length === 0) return new Map();
    const rows = await tx.purchaseInvoice.findMany({
      where: {
        requestId: { in: [...new Set(requestIds)] },
        state: 'CONFIRMED',
        invoiceId: { not: null },
      },
      select: { requestId: true, invoiceId: true },
      orderBy: [{ serviceMonth: 'asc' }, { decidedAt: 'asc' }, { id: 'asc' }],
    });
    const byRequest = new Map<string, string[]>();
    for (const row of rows) {
      if (row.requestId === null || row.invoiceId === null) continue;
      const list = byRequest.get(row.requestId) ?? [];
      list.push(row.invoiceId);
      byRequest.set(row.requestId, list);
    }

    return byRequest;
  }

  /** Transfer replacement links (`access_requests.replaces_assignment_id`) for K1 annual chain resolution (`F-7`). */
  async replacedAssignments(
    tx: DbTx,
    candidates: readonly YearStartCandidate[],
  ): Promise<{ requestId: string; assignmentId: string }[]> {
    const ids = candidates.filter((candidate) => candidate.type !== 'RENEWAL').map((candidate) => candidate.id);
    if (ids.length === 0) return [];
    const rows = await tx.accessRequest.findMany({
      where: { id: { in: ids }, replacesAssignmentId: { not: null } },
      select: { id: true, replacesAssignmentId: true },
      orderBy: { id: 'asc' },
    });

    return rows.flatMap((row) =>
      row.replacesAssignmentId === null ? [] : [{ requestId: row.id, assignmentId: row.replacesAssignmentId }],
    );
  }

  /** Renewal request ids whose `successorAssignmentId` is among `assignmentIds`, for K1 invoice lookup along chains. */
  async renewalRequestIdsByAssignments(
    tx: DbTx,
    assignmentIds: readonly string[],
  ): Promise<{ requestId: string; assignmentId: string }[]> {
    if (assignmentIds.length === 0) return [];
    const rows = await tx.accessRequestRenewal.findMany({
      where: { successorAssignmentId: { in: [...new Set(assignmentIds)] } },
      select: { requestId: true, successorAssignmentId: true },
      orderBy: { requestId: 'asc' },
    });

    return rows.flatMap((row) =>
      row.successorAssignmentId === null ? [] : [{ requestId: row.requestId, assignmentId: row.successorAssignmentId }],
    );
  }
}

/**
 * What the approval kept of `year` for each person of the groups among these requests, in dong: the unheld lines of `year`, and for a group with no end
 * approved before the year before, the latest unheld line of every earlier year. The one read of the pass of 01/01 and of the running cost of the year after.
 */
export async function keptLinesOfGroups(
  repo: Pick<YearStartCommitmentsRepo, 'keptNextYearOfLines' | 'keptPerpetualLines'>,
  tx: DbTx,
  candidates: readonly YearStartCandidate[],
  year: number,
): Promise<Map<string, Map<string, bigint>>> {
  const groups = candidates.filter((candidate) => candidate.type === 'GROUP_GRANT');
  const kept = await repo.keptNextYearOfLines(
    tx,
    groups.map((group) => group.id),
    year,
  );
  const stale = groups.filter((group) => isStalePerpetualGroup(group, year)).map((group) => group.id);
  if (stale.length > 0) {
    for (const [requestId, lines] of await repo.keptPerpetualLines(tx, stale, year)) kept.set(requestId, lines);
  }

  return kept;
}
