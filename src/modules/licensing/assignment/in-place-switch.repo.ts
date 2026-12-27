import type { BusinessDate } from '../../../core/business-date';
import { toDateColumn } from '../../../core/business-date';
import type { Prisma } from '../../../generated/prisma/client';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';

export { NOT_PENDING_IN_PLACE, SQL_NOT_PENDING_IN_PLACE } from '../seat-history/in-place-switch-pending.policy';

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
