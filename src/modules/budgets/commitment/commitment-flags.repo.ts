import { Prisma } from '../../../generated/prisma/client';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { CommitmentFlag } from '../public/budgets.types';

/** Any commitment suppresses the checklist fallback, even when the preceding year has no row. */
export async function readYearStartFlags(
  tx: DbTx,
  requestIds: readonly string[],
  previousYear: number,
): Promise<Map<string, CommitmentFlag[]>> {
  if (requestIds.length === 0) return new Map();
  const rows = await tx.$queryRaw<{ requestId: string; flags: CommitmentFlag[] }[]>(Prisma.sql`
    SELECT DISTINCT ON ("request_id") "request_id" AS "requestId",
           CASE WHEN "year" = ${previousYear} THEN "flags" ELSE ARRAY[]::text[] END AS "flags"
      FROM "budget_commitments"
     WHERE "request_id" IN (${Prisma.join(requestIds.map((id) => Prisma.sql`${id}::uuid`))})
     ORDER BY "request_id", ("year" = ${previousYear}) DESC, "year" DESC`);

  return new Map(rows.map((row) => [row.requestId, row.flags]));
}
