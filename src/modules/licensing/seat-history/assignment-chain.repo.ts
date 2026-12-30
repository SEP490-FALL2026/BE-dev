import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client';
import type { BusinessDate } from '../../../core/business-date';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AssignmentSource } from '../public/licensing.types';
import { renewalCarryTails } from './renewal-carry-chain.repo';

export interface RenewalChainRow {
  assignmentId: string;
  employeeId: string;
  planId: string;
  subscriptionId: string | null;
  source: AssignmentSource;
  validFrom: BusinessDate;
  validUntil: BusinessDate | null;
}

interface ChainRequest {
  requestId: string;
  previousRequestId: string | null;
  renewedEnd: BusinessDate | null;
}

/**
 * Reads the chain of assignments a right was carried through: a renewal carries a seat to the next assignment (`RENEWAL_CARRY`), a handover
 * to another person (`HANDOVER`), each pointing back at the one before by `predecessor_id`. Nothing here writes; the writer of
 * `license_assignments` is `AssignmentRepo`.
 */
@Injectable()
export class AssignmentChainRepo {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * The request whose grant made the right this assignment continues: the request of the most recently completed grant task among the
   * assignment and its predecessors, with the days the seat that grant made began and ends (the end null when it has none). Null for a right that
   * no request made (the baseline, a role). It is what the money a request holds for the right is found by, whichever assignment of the chain is
   * ended: a request with months of use records no end date, so the seat it made says the last day it pays for and, with its start, the days its
   * months begin on (B-C1). Revocation already finds renewal commitments through coverage, so this lookup stays on the
   * grant while the seat-cost lookup below attributes a continuation to its own request.
   */
  async grantOfChain(
    tx: DbTx,
    assignmentId: string,
  ): Promise<{ requestId: string; employeeId: string; startDate: BusinessDate; endDate: BusinessDate | null } | null> {
    const rows = await tx.$queryRaw<
      { request_id: string; employee_id: string; start_date: string; end_date: string | null }[]
    >`
      WITH RECURSIVE chain AS (
        SELECT "id", "predecessor_id" FROM "license_assignments" WHERE "id" = ${assignmentId}::uuid
        UNION
        SELECT a."id", a."predecessor_id" FROM "license_assignments" a JOIN chain c ON a."id" = c."predecessor_id"
      )
      SELECT t."request_id" AS request_id, s."employee_id" AS employee_id, to_char(s."valid_from", 'YYYY-MM-DD') AS start_date,
             to_char(s."expected_end_date", 'YYYY-MM-DD') AS end_date
        FROM "provisioning_tasks" t
        JOIN "license_assignments" s ON s."id" = t."assignment_id"
       WHERE t."assignment_id" IN (SELECT "id" FROM chain)
         AND t."kind" = 'GRANT'
         AND t."status" = 'COMPLETED'
         AND t."request_id" IS NOT NULL
       ORDER BY t."completed_at" DESC NULLS LAST, t."id" DESC
       LIMIT 1`;

    return rows[0] === undefined
      ? null
      : {
          requestId: rows[0].request_id,
          employeeId: rows[0].employee_id,
          startDate: rows[0].start_date,
          endDate: rows[0].end_date,
        };
  }

  /**
   * For seat costs, find the requests from completed grants and extensions in each chain. An extension belongs to the
   * record it created, while its task points to that record's predecessor.
   */
  async grantsOfChains(
    db: Pick<DbTx, '$queryRaw'>,
    assignmentIds: readonly string[],
  ): Promise<Map<string, ChainRequest>> {
    if (assignmentIds.length === 0) return new Map();
    const rows = await db.$queryRaw<{ assignment_id: string; request_id: string; renewed_end: string | null }[]>`
      WITH RECURSIVE chain AS (
        SELECT "id" AS root, "id", "predecessor_id" FROM "license_assignments" WHERE "id" = ANY(${[...assignmentIds]}::uuid[])
        UNION
        SELECT c.root, a."id", a."predecessor_id" FROM "license_assignments" a JOIN chain c ON a."id" = c."predecessor_id"
      )
      SELECT c.root::text AS assignment_id, t."request_id"::text AS request_id,
             CASE WHEN t."kind" = 'EXTEND' THEN to_char(s."expected_end_date", 'YYYY-MM-DD') END AS renewed_end
        FROM chain c JOIN "provisioning_tasks" t
          ON (t."kind" = 'GRANT' AND t."assignment_id" = c."id")
          OR (t."kind" = 'EXTEND' AND t."assignment_id" = c."predecessor_id")
        JOIN "license_assignments" s ON s."id" = t."assignment_id"
       WHERE t."status" = 'COMPLETED' AND t."request_id" IS NOT NULL
       ORDER BY c.root, t."completed_at" DESC NULLS LAST, t."id" DESC`;

    const requests = new Map<string, ChainRequest>();
    for (const { assignment_id, request_id, renewed_end } of rows) {
      const latest = requests.get(assignment_id);
      if (!latest) {
        requests.set(assignment_id, { requestId: request_id, previousRequestId: null, renewedEnd: renewed_end });
      } else if (latest.previousRequestId === null && latest.requestId !== request_id) {
        latest.previousRequestId = request_id;
      }
    }

    return requests;
  }

  /**
   * The assignment and every one it continues (`predecessor_id`: a renewal, a handover), the given one first: the records a request to go
   * on using names (its renewal records), so the module of requests finds every request that holds money for the right.
   */
  async chainOf(tx: DbTx, assignmentId: string): Promise<string[]> {
    const rows = await tx.$queryRaw<{ id: string }[]>`
      WITH RECURSIVE chain AS (
        SELECT "id", "predecessor_id", 0 AS depth FROM "license_assignments" WHERE "id" = ${assignmentId}::uuid
        UNION
        SELECT a."id", a."predecessor_id", c.depth + 1 FROM "license_assignments" a JOIN chain c ON a."id" = c."predecessor_id"
      )
      SELECT "id"::text AS id FROM chain ORDER BY depth`;

    return rows.map((row) => row.id);
  }

  async renewalCarryTailDatesOf(
    assignmentIds: readonly string[],
    tx?: DbTx,
  ): Promise<Map<string, { heldUntil: BusinessDate | null; expectedEndOn: BusinessDate | null }>> {
    if (assignmentIds.length === 0) return new Map();
    const rows = await (tx ?? this.prisma).$queryRaw<
      { assignmentId: string; heldUntil: BusinessDate | null; expectedEndOn: BusinessDate | null }[]
    >`
      SELECT root_id::text AS "assignmentId", valid_until::text AS "heldUntil",
             expected_end_date::text AS "expectedEndOn"
        FROM (${renewalCarryTails(Prisma.sql`${[...assignmentIds]}::uuid[]`)}) tail
    `;
    return new Map(rows.map(({ assignmentId, ...dates }) => [assignmentId, dates]));
  }

  /** A right and its contiguous renewal predecessors for the same holder and plan, newest first. */
  renewalChainBackOf(tx: DbTx, assignmentId: string): Promise<RenewalChainRow[]> {
    return tx.$queryRaw<RenewalChainRow[]>`
      WITH RECURSIVE chain AS (
        SELECT id, predecessor_id, employee_id, plan_id, subscription_id, source, valid_from, valid_until, 0 AS depth
        FROM license_assignments
        WHERE id = ${assignmentId}::uuid AND failed_at IS NULL AND cancelled_at IS NULL
        UNION ALL
        SELECT a.id, a.predecessor_id, a.employee_id, a.plan_id, a.subscription_id,
               a.source, a.valid_from, a.valid_until, c.depth + 1
        FROM chain c
        JOIN license_assignments a ON a.id = c.predecessor_id
          AND a.valid_until = c.valid_from AND a.valid_from < c.valid_from
          AND a.employee_id = c.employee_id AND a.plan_id = c.plan_id
        WHERE c.source = 'RENEWAL_CARRY' AND a.failed_at IS NULL AND a.cancelled_at IS NULL
      )
      SELECT id::text AS "assignmentId", employee_id::text AS "employeeId", plan_id::text AS "planId",
             subscription_id::text AS "subscriptionId", source,
             to_char(valid_from, 'YYYY-MM-DD') AS "validFrom", to_char(valid_until, 'YYYY-MM-DD') AS "validUntil"
      FROM chain ORDER BY depth`;
  }

  /** Whether a right is continued by an assignment that was not failed or cancelled. */
  async hasLiveSuccessor(tx: DbTx, assignmentId: string): Promise<boolean> {
    const [row] = await tx.$queryRaw<{ found: boolean }[]>`
      SELECT EXISTS (
        SELECT 1 FROM license_assignments
         WHERE (predecessor_id = ${assignmentId}::uuid OR switch_source_assignment_id = ${assignmentId}::uuid)
           AND failed_at IS NULL AND cancelled_at IS NULL
      ) AS found`;
    return row.found;
  }

  /** The assignments that continued each snapshot right by renewal for the same holder, including the snapshot right itself. */
  async renewalCarryChainsOf(
    tx: DbTx | undefined,
    assignmentIds: readonly string[],
    employeeId: string,
  ): Promise<Map<string, string[]>> {
    if (assignmentIds.length === 0) return new Map();
    const rows = await (tx ?? this.prisma).$queryRaw<{ root_id: string; id: string }[]>`
      WITH RECURSIVE chain AS (
        SELECT id AS root_id, id, valid_until
          FROM license_assignments
         WHERE id = ANY(${[...assignmentIds]}::uuid[]) AND employee_id = ${employeeId}::uuid AND kind = 'PERSONAL'
        UNION
        SELECT c.root_id, a.id, a.valid_until
          FROM license_assignments a JOIN chain c ON a.predecessor_id = c.id AND a.valid_from = c.valid_until
         WHERE a.source = 'RENEWAL_CARRY' AND a.kind = 'PERSONAL' AND a.employee_id = ${employeeId}::uuid
           AND a.failed_at IS NULL AND a.cancelled_at IS NULL
      )
      SELECT root_id::text, id::text FROM chain`;

    const chains = new Map<string, string[]>();
    for (const { root_id, id } of rows) {
      const chain = chains.get(root_id);
      if (chain) chain.push(id);
      else chains.set(root_id, [id]);
    }
    return chains;
  }

  /** Resolves the top-most K1 annual ancestor (`predecessor_id`) for Tier 0 advisory locking. */
  async k1RootOf(tx: DbTx, assignmentId: string): Promise<string> {
    const rows = await tx.$queryRaw<{ id: string }[]>`
      WITH RECURSIVE anc AS (
        SELECT "id", "predecessor_id", 0 AS depth
          FROM "license_assignments" WHERE "id" = ${assignmentId}::uuid
        UNION
        SELECT a."id", a."predecessor_id", anc.depth + 1
          FROM "license_assignments" a
          JOIN anc ON a."id" = anc."predecessor_id"
         WHERE anc.depth < 64
      )
      SELECT "id"::text AS id FROM anc ORDER BY depth DESC, "id" ASC LIMIT 1`;

    return rows[0]?.id ?? assignmentId;
  }

  /** Reads K1 commitment terms stored on an assignment (`personalCommitmentMonths`, `billingAnchorOn`). */
  async k1TermsOf(
    db: Pick<DbTx, '$queryRaw'>,
    assignmentId: string,
  ): Promise<{ personalCommitmentMonths: 1 | 12 | null; billingAnchorOn: BusinessDate | null } | null> {
    const rows = await db.$queryRaw<{ pcm: number | null; anchor: string | null }[]>`
      SELECT "personal_commitment_months" AS pcm,
             to_char("billing_anchor_on", 'YYYY-MM-DD') AS anchor
        FROM "license_assignments"
       WHERE "id" = ${assignmentId}::uuid
       LIMIT 1`;
    const row = rows[0];
    if (!row) return null;

    return {
      personalCommitmentMonths: row.pcm === 1 || row.pcm === 12 ? row.pcm : null,
      billingAnchorOn: row.anchor,
    };
  }

  /**
   * Forward CTE from `assignmentId` along `successor.predecessor_id = c.id` for the same `employeeId`,
   * PERSONAL kind, not failed/cancelled (stops automatically if HANDOVER changes employee_id).
   * Returns the last record in the chain with `valid_until IS NULL` (including future `valid_from`
   * from ahead-of-period RENEWAL_CARRY, SPEC §3.3 R2-1), or null if none.
   */
  async liveSuccessorOf(tx: DbTx, assignmentId: string, employeeId: string): Promise<string | null> {
    const rows = await tx.$queryRaw<{ id: string }[]>`
      WITH RECURSIVE forward AS (
        SELECT "id", "valid_until", 0 AS depth
          FROM "license_assignments"
         WHERE "id" = ${assignmentId}::uuid
           AND "employee_id" = ${employeeId}::uuid
           AND "kind" = 'PERSONAL'
           AND "failed_at" IS NULL
           AND "cancelled_at" IS NULL
        UNION ALL
        SELECT a."id", a."valid_until", f.depth + 1
          FROM "license_assignments" a
          JOIN forward f ON a."predecessor_id" = f."id"
         WHERE a."employee_id" = ${employeeId}::uuid
           AND a."kind" = 'PERSONAL'
           AND a."failed_at" IS NULL
           AND a."cancelled_at" IS NULL
           AND f.depth < 64
      )
      SELECT "id"::text AS id
        FROM forward
       WHERE "valid_until" IS NULL
       ORDER BY depth DESC, "id" DESC
       LIMIT 1`;

    return rows[0]?.id ?? null;
  }

  /**
   * Forward CTE from `assignmentId` along `successor.predecessor_id = c.id` for `employeeId` (PERSONAL, not failed/cancelled).
   * Returns every distinct non-null `subscription_id` still held on or after `today` (`valid_until IS NULL OR valid_until > today`, R2-5).
   */
  async forwardSubscriptionsHeldFrom(
    tx: DbTx,
    assignmentId: string,
    employeeId: string,
    today: BusinessDate,
  ): Promise<string[]> {
    const rows = await tx.$queryRaw<{ subscription_id: string }[]>`
      WITH RECURSIVE forward AS (
        SELECT "id", "subscription_id", "valid_until", 0 AS depth
          FROM "license_assignments"
         WHERE "id" = ${assignmentId}::uuid
           AND "employee_id" = ${employeeId}::uuid
           AND "kind" = 'PERSONAL'
           AND "failed_at" IS NULL
           AND "cancelled_at" IS NULL
        UNION ALL
        SELECT a."id", a."subscription_id", a."valid_until", f.depth + 1
          FROM "license_assignments" a
          JOIN forward f ON a."predecessor_id" = f."id"
         WHERE a."employee_id" = ${employeeId}::uuid
           AND a."kind" = 'PERSONAL'
           AND a."failed_at" IS NULL
           AND a."cancelled_at" IS NULL
           AND f.depth < 64
      )
      SELECT DISTINCT "subscription_id"::text AS subscription_id
        FROM forward
       WHERE "subscription_id" IS NOT NULL
         AND ("valid_until" IS NULL OR "valid_until" > ${today}::date)`;

    return rows.map((row) => row.subscription_id);
  }
}
