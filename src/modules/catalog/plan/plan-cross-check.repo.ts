import { Prisma } from '../../../generated/prisma/client';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';

type CandidateRow = { planId: string; planIds: string[]; groupName: string | null };
type Candidates = { planIds: string[]; truncated: boolean; groupName: string | null };

/** The bounded same-group read shared with PlanRepo; no provider or additional dependency. */
export async function readSimilarPlanIds(
  db: DbTx,
  planIds: readonly string[],
  options: { includeSameApplication: true },
): Promise<Map<string, Candidates>> {
  if (planIds.length === 0) return new Map();
  const rows = await db.$queryRaw<CandidateRow[]>(Prisma.sql`
    SELECT own.id AS "planId", own_group.name AS "groupName", ARRAY(
      SELECT other.id
        FROM plans other
        JOIN applications other_app ON other_app.id = other.application_id
       WHERE other_app.functional_group_id = own_app.functional_group_id
         AND own_group.system_key IS DISTINCT FROM 'OTHER'
         AND other.id <> own.id
         AND (${options.includeSameApplication} OR other_app.id <> own_app.id)
       ORDER BY other.id LIMIT 500
    ) AS "planIds"
      FROM plans own
      JOIN applications own_app ON own_app.id = own.application_id
      LEFT JOIN functional_groups own_group ON own_group.id = own_app.functional_group_id
     WHERE own.id = ANY(${[...planIds]}::uuid[])`);
  return new Map(rows.map(({ planId, ...value }) => [planId, { ...value, truncated: value.planIds.length >= 500 }]));
}

/** Reads the open lines of the periods that have an open line for this plan. */
export function readTierLines(
  tx: DbTx,
  id: string,
): Promise<Array<{ subscriptionId: string; planId: string; tier: string | null }>> {
  return tx.$queryRaw`
    SELECT l.subscription_id AS "subscriptionId", l.plan_id AS "planId", p.tier
      FROM subscription_lines l
      JOIN plans p ON p.id = l.plan_id
     WHERE l.closed_reason IS NULL
       AND EXISTS (
         SELECT 1 FROM subscription_lines own
          WHERE own.subscription_id = l.subscription_id AND own.plan_id = ${id}::uuid AND own.closed_reason IS NULL
       )
     ORDER BY l.subscription_id, l.plan_id`;
}
