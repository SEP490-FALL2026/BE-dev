import type { BusinessDate } from '../../../core/business-date';
import { toDateColumn } from '../../../core/business-date';
import { Prisma } from '../../../generated/prisma/client';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';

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

/** Whether an already-read assignment record is a pending in-place plan switch row. */
export function isPendingInPlace(record: {
  switchSourceAssignmentId: string | null;
  grantedOn: BusinessDate | null;
  validUntil: BusinessDate | null;
}): boolean {
  return record.switchSourceAssignmentId !== null && record.grantedOn === null && record.validUntil === null;
}

const holdingOn = (day: BusinessDate): Prisma.LicenseAssignmentWhereInput => ({
  failedAt: null,
  cancelledAt: null,
  OR: [{ validUntil: null }, { validUntil: { gt: toDateColumn(day) } }],
});

export async function findPendingInPlaceSwitchForSource(tx: DbTx, sourceAssignmentId: string): Promise<string | null> {
  const row = await tx.licenseAssignment.findFirst({
    where: { switchSourceAssignmentId: sourceAssignmentId, grantedOn: null, validUntil: null },
    select: { id: true },
    orderBy: { id: 'asc' },
  });
  return row?.id ?? null;
}

export async function findLivePersonalConflictExcluding(
  tx: DbTx,
  input: { subscriptionId: string; employeeId: string; excludeAssignmentId: string; today: BusinessDate },
): Promise<string | null> {
  const row = await tx.licenseAssignment.findFirst({
    where: {
      subscriptionId: input.subscriptionId,
      employeeId: input.employeeId,
      kind: 'PERSONAL',
      isMachineAccount: false,
      id: { not: input.excludeAssignmentId },
      ...holdingOn(input.today),
    },
    select: { id: true },
    orderBy: { id: 'asc' },
  });
  return row?.id ?? null;
}

export async function findLiveAccountConflictExcluding(
  tx: DbTx,
  input: {
    subscriptionId: string;
    normalizedAccountIdentifier: string;
    excludeAssignmentId: string;
    today: BusinessDate;
  },
): Promise<string | null> {
  const row = await tx.licenseAssignment.findFirst({
    where: {
      subscriptionId: input.subscriptionId,
      normalizedAccountIdentifier: input.normalizedAccountIdentifier,
      id: { not: input.excludeAssignmentId },
      ...holdingOn(input.today),
    },
    select: { id: true },
    orderBy: { id: 'asc' },
  });
  return row?.id ?? null;
}

export async function findPendingInPlaceByEmployee(
  tx: DbTx,
  subscriptionId: string,
  employeeId: string,
): Promise<string | null> {
  const row = await tx.licenseAssignment.findFirst({
    where: { subscriptionId, employeeId, switchSourceAssignmentId: { not: null }, grantedOn: null, validUntil: null },
    select: { id: true },
    orderBy: { id: 'asc' },
  });
  return row?.id ?? null;
}

export async function findPendingInPlaceByAccount(
  tx: DbTx,
  subscriptionId: string,
  normalizedAccountIdentifier: string,
): Promise<string | null> {
  const row = await tx.licenseAssignment.findFirst({
    where: {
      subscriptionId,
      normalizedAccountIdentifier,
      switchSourceAssignmentId: { not: null },
      grantedOn: null,
      validUntil: null,
    },
    select: { id: true },
    orderBy: { id: 'asc' },
  });
  return row?.id ?? null;
}

export async function recordInPlaceSwitchRow(
  tx: DbTx,
  input: {
    grantTaskId: string;
    organizationId: string;
    sourceAssignmentId: string;
    newAssignmentId: string;
    endedOn: BusinessDate;
  },
): Promise<void> {
  await tx.licenseAssignmentInPlaceSwitch.create({
    data: {
      grantTaskId: input.grantTaskId,
      organizationId: input.organizationId,
      sourceAssignmentId: input.sourceAssignmentId,
      newAssignmentId: input.newAssignmentId,
      endedOn: toDateColumn(input.endedOn),
    },
  });
}
