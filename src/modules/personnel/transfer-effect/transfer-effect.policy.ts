import type { BusinessDate } from '../../../core/business-date';

/**
 * The rights of the person that are rights of the old department: the ones held when the transfer takes effect, that is, that
 * began on that day or before. A right that begins after was granted later, to a request of the new head, and is not taken back. A right
 * granted on the day itself is the old department's: its request was sent from there and its grant completed before the system noticed the day.
 */
export function heldOnOrBefore<T extends { effectiveFrom: BusinessDate }>(
  seats: readonly T[],
  effectiveOn: BusinessDate,
): T[] {
  return seats.filter((seat) => seat.effectiveFrom <= effectiveOn);
}

/**
 * The revocation due date for a transfer's old right: max(effectiveOn, openedOn) as a calendar day (no working-day shift).
 * Reopening a failed task uses the same rule with the reopen date.
 */
export function transferRevocationDueOn(effectiveOn: BusinessDate, openedOn: BusinessDate): BusinessDate {
  return openedOn > effectiveOn ? openedOn : effectiveOn;
}

/**
 * Whether a right a person holds is a right of the old department of their transfer: named in the snapshot taken when the transfer took effect.
 */
export function isOldRightOf(
  transfer: { effectiveOn?: BusinessDate; pictureIds: readonly string[] | null },
  right: { assignmentId: string; effectiveFrom?: BusinessDate },
): boolean {
  return transfer.pictureIds !== null && transfer.pictureIds.includes(right.assignmentId);
}

/** Where a transfer stands: waiting, revoking old rights, closed, or cancelled. */
export type TransferPhase = 'PENDING' | 'REVOKING' | 'CLOSED' | 'CANCELLED';

/**
 * The phase of a transfer: waiting for its day, revoking once effective and open, closed, or cancelled.
 */
export function transferPhase(transfer: {
  status: 'PENDING' | 'EFFECTIVE' | 'CANCELLED';
  closed: boolean;
}): TransferPhase {
  if (transfer.status === 'PENDING') return 'PENDING';
  if (transfer.status === 'CANCELLED') return 'CANCELLED';

  return transfer.closed ? 'CLOSED' : 'REVOKING';
}
