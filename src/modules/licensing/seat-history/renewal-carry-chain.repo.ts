import { Prisma } from '../../../generated/prisma/client';

/** Applies to the assignment `a` and its direct successor `n`. */
export const contiguousRenewalCarry = Prisma.sql`
  n.source = 'RENEWAL_CARRY' AND n.valid_from = a.valid_until
  AND n.employee_id = a.employee_id AND n.plan_id = a.plan_id
`;

export const MAX_ASSIGNMENT_CHAIN_DEPTH = 64;

/** Last non-void assignment of each contiguous renewal chain, including a zero-day root replaced by carrying. */
export function renewalCarryTails(rootIds: Prisma.Sql): Prisma.Sql {
  return Prisma.sql`
    WITH RECURSIVE carry AS (
      SELECT id AS root_id, id, 0 AS depth
        FROM license_assignments WHERE id = ANY(${rootIds}) AND failed_at IS NULL
      UNION ALL
      SELECT c.root_id, n.id, c.depth + 1
        FROM carry c
        JOIN license_assignments a ON a.id = c.id
        JOIN license_assignments n ON n.predecessor_id = c.id
       WHERE ${contiguousRenewalCarry} AND n.failed_at IS NULL AND c.depth < ${MAX_ASSIGNMENT_CHAIN_DEPTH}
    )
    SELECT DISTINCT ON (c.root_id) c.root_id, a.valid_until, a.expected_end_date
      FROM carry c JOIN license_assignments a ON a.id = c.id
     WHERE a.cancelled_at IS NULL
     ORDER BY c.root_id, c.depth DESC, a.valid_from DESC, a.id DESC
  `;
}
