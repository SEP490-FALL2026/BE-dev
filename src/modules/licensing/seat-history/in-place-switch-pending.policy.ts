import { Prisma } from '../../../generated/prisma/client';

/**
 * A pending in-place plan switch row (`switch_source_assignment_id IS NOT NULL AND granted_on IS NULL AND valid_until IS NULL`)
 * holds a seat on the target line while the old right is still active; read paths that list or count held rights exclude it so
 * the person is not counted twice (`SPEC-S 2.0 §5.6`).
 */
export const NOT_PENDING_IN_PLACE: Prisma.LicenseAssignmentWhereInput = {
  NOT: { switchSourceAssignmentId: { not: null }, grantedOn: null, validUntil: null },
};

/** Raw-SQL predicate matching {@link NOT_PENDING_IN_PLACE} for table alias `a`. */
export const SQL_NOT_PENDING_IN_PLACE = Prisma.sql`NOT (a."switch_source_assignment_id" IS NOT NULL AND a."granted_on" IS NULL AND a."valid_until" IS NULL)`;
