import { Prisma } from '../../../generated/prisma/client';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { CommitmentFlag } from '../public/budgets.types';

/**
 * The flags of the most recent commitment of each request made for a year before `beforeYear` (the year being created), whatever the gap:
 * a request flagged two years ago and not committed last year keeps its flag. A request with no earlier commitment is left out of the
 * map, which sends the caller to the checklist fallback; an earlier commitment without flags is in the map with an empty list and
 * suppresses that fallback.
 */
export async function readYearStartFlags(
  tx: DbTx,
  requestIds: readonly string[],
  beforeYear: number,
): Promise<Map<string, CommitmentFlag[]>> {
  if (requestIds.length === 0) return new Map();
  const rows = await tx.$queryRaw<{ requestId: string; flags: CommitmentFlag[] }[]>(Prisma.sql`
    SELECT DISTINCT ON ("request_id") "request_id" AS "requestId", "flags"
      FROM "budget_commitments"
     WHERE "request_id" IN (${Prisma.join(requestIds.map((id) => Prisma.sql`${id}::uuid`))})
       AND "year" < ${beforeYear}
     ORDER BY "request_id", "year" DESC`);

  return new Map(rows.map((row) => [row.requestId, row.flags]));
}
