import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client';
import { DONG } from '../../../core/money/money';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';

/**
 * Shared SQL predicate for a request still waiting on spend approval (`BR-MF1-06f`, `QĐ-117k`(2), SPEC §4.2.1).
 * Expects `access_requests r` and the latest `request_budget_checks` lateral alias `latest` in scope.
 */
export function pendingSpendCondition(excludeEarlierSameTicket: Prisma.Sql = Prisma.empty): Prisma.Sql {
  // Shared "returned after latest check" rule (`QĐ-117k`(2)); matches `SPEND_APPROVER_RETURN_WHERE` + `isSpendReturnedAfterCheck`.
  const notReturnedAfterCheck = Prisma.sql`NOT EXISTS (
    SELECT 1 FROM approval_records a
    JOIN access_request_steps s ON s.id = a.step_id
    WHERE a.request_id = r.id
      AND s.kind = 'SPEND_APPROVAL'
      AND a.decision = 'RETURNED'
      AND a.decided_at > latest.ran_at
  )`;

  return Prisma.sql`(latest.outcome IN ('WITHIN_BASE', 'USES_RESERVE') OR latest.outcome IS NULL)
    AND (
      EXISTS (
        SELECT 1 FROM access_request_steps s
         WHERE s.request_id = r.id AND s.kind = 'SPEND_APPROVAL' AND s.state IN ('PENDING', 'WAITING')
      )
      OR (r.state = 'AWAITING_SPEND_SUBMISSION' AND latest.outcome = 'USES_RESERVE'
          AND NOT EXISTS (SELECT 1 FROM request_supplements p WHERE p.request_id = r.id AND p.created_at > latest.ran_at)
          AND ${notReturnedAfterCheck}
          ${excludeEarlierSameTicket})
    )`;
}

/** A request waiting for the spending approver that carries an amount into `year`. */
export interface PendingCarriedOverRecord {
  requestId: string;
  departmentId: string;
  state: string;
  planId: string | null;
  amountMinor: bigint;
}

/** Display fallback for `NEW_SOFTWARE` requests that do not have a catalog plan yet. */
export interface ProposalDisplayName {
  applicationName: string;
  planName: string | null;
}

interface PendingRow {
  request_id: string;
  department_id: string;
  state: string;
  plan_id: string | null;
  amount_minor: bigint;
}

/**
 * Raw SQL reads for the single-source carried-over rows (`SPEC §4.2.1`): `PENDING_SPEND` requests sharing
 * `pendingSpendCondition` with `BudgetCheckRepo.queryPending`, plus proposal names for requests without a plan.
 */
@Injectable()
export class CarriedOverRowsRepo {
  async findPendingNextYear(tx: DbTx, organizationId: string, year: number): Promise<PendingCarriedOverRecord[]> {
    const priorYear = year - 1;
    const rows = await tx.$queryRaw<PendingRow[]>`
      SELECT pending.request_id,
             pending.department_id,
             pending.state,
             pending.plan_id,
             pending.amount_minor
        FROM (
          SELECT r.id AS request_id,
                 r.department_id,
                 r.state::text AS state,
                 r.plan_id,
                 COALESCE(
                   CASE
                     WHEN r.type = 'GROUP_GRANT' THEN
                       COALESCE(
                         (SELECT SUM(la.amount_minor)::bigint
                            FROM access_request_line_amounts la
                           WHERE la.request_id = r.id
                             AND la.held = false
                             AND la.budget_year = ${year}::int
                             AND la.released_at IS NULL
                             AND la.currency = ${DONG}),
                         CASE
                           WHEN r.budget_year = ${priorYear}::int AND r.amount_currency = ${DONG}
                             THEN r.next_year_amount_minor
                           ELSE NULL
                         END
                       )
                     WHEN r.budget_year = ${priorYear}::int AND r.amount_currency = ${DONG}
                       THEN r.next_year_amount_minor
                     ELSE NULL
                   END,
                   0
                 )::bigint AS amount_minor
            FROM access_requests r
            JOIN LATERAL (
              SELECT c.id, c.outcome, c.ran_at, c.cost_center_id
                FROM request_budget_checks c
               WHERE c.request_id = r.id
               ORDER BY c.number DESC
               LIMIT 1
            ) latest ON true
           WHERE r.organization_id = ${organizationId}::uuid
             AND ${pendingSpendCondition()}
        ) pending
       WHERE pending.amount_minor > 0
       ORDER BY pending.request_id ASC`;

    return rows.map((row) => ({
      requestId: row.request_id,
      departmentId: row.department_id,
      state: row.state,
      planId: row.plan_id,
      amountMinor: row.amount_minor,
    }));
  }

  /** Software/plan names for requests without a linked catalog `planId` (`NEW_SOFTWARE`). */
  async proposalNamesOf(tx: DbTx, requestIds: readonly string[]): Promise<Map<string, ProposalDisplayName>> {
    if (requestIds.length === 0) return new Map();
    const rows = await tx.accessRequest.findMany({
      where: { id: { in: [...requestIds] } },
      select: {
        id: true,
        proposal: { select: { softwareName: true } },
        assessment: { select: { plannedPlanName: true } },
      },
    });

    return new Map(
      rows.map((row) => [
        row.id,
        {
          applicationName: row.proposal?.softwareName ?? '',
          planName: row.assessment?.plannedPlanName ?? null,
        },
      ]),
    );
  }
}
