import type { DbTx } from '../../../../infrastructure/database/transaction-runner';

export async function lockTierPlansShared(tx: DbTx, ids: readonly string[]): Promise<void> {
  if (ids.length === 0) return;
  await tx.$queryRaw`SELECT id FROM plans WHERE id = ANY(${[...ids]}::uuid[]) ORDER BY id FOR SHARE`;
}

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
