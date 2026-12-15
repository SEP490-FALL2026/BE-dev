import { compareSeatLockOrder } from '../../../core/seat-lock-order';
import type { BusinessDate } from '../../../core/business-date';
import { isRevocableType } from '../departure-deadline/departure-impact.policy';
import { isOldRightOf } from './transfer-effect.policy';
import type { HeldTransfer } from './transfer-effect.types';

/** What the sweep needs to know of a transfer to decide what it owes it. */
export interface SweptTransfer {
  status: 'PENDING' | 'EFFECTIVE' | 'CANCELLED';
  closed: boolean;
  /** The snapshot of the rights taken when the transfer took effect exists. */
  hasSnapshot: boolean;
}

/** The facts of a held transfer as the policy of the sweep reads them. */
export const sweptOf = (held: HeldTransfer): SweptTransfer => ({
  status: held.status,
  closed: held.closed,
  hasSnapshot: held.snapshotBefore !== null,
});

/** Whether the transfer is effective, still open, and has its snapshot so old rights are taken back. */
export function revocationDue(transfer: SweptTransfer): boolean {
  return transfer.status === 'EFFECTIVE' && !transfer.closed && transfer.hasSnapshot;
}

/**
 * The personal rights the system takes back when the grace ends (`QĐ-110p`, C.1): the rights of the old department (the ones the picture of the day the
 * transfer took effect names; for a transfer from before the grace, which has none, the ones begun on that day or before — `isOldRightOf`), that are still
 * in force (a right with an end is revoked already or ends by itself) and that a task can take away (K3 has no revocation: nothing could close the
 * transfer if it waited for one). A right granted after the picture, even on the day itself, is the new department's. A right the person asked for again on
 * the same subscription in the grace was ended by the grant (R-49) and is not listed.
 */
export function rightsToTakeBack<
  T extends {
    assignmentId: string;
    subscriptionId: string | null;
    effectiveFrom: BusinessDate;
    validUntil: BusinessDate | null;
    provisioningType: string;
  },
>(seats: readonly T[], transfer: { effectiveOn: BusinessDate; pictureIds: readonly string[] | null }): T[] {
  return seats
    .filter(
      (seat) => isOldRightOf(transfer, seat) && seat.validUntil === null && isRevocableType(seat.provisioningType),
    )
    .sort(compareSeatLockOrder);
}

/** The ids of the rights the picture of a held transfer names; null when it has none (a transfer from before the grace). */
export const pictureIdsOf = (held: Pick<HeldTransfer, 'snapshotBefore'>): string[] | null =>
  held.snapshotBefore?.rights.map((right) => right.assignmentId) ?? null;

/** A grant of a right asked for again (R-49) that has neither been done nor failed nor been cancelled, and the right of the person it ended. */
export interface WaitingRegrant {
  replacedAssignmentId: string;
  replacedEffectiveFrom: BusinessDate;
}

/**
 * How many grants of a right asked for again wait for the picture of a transfer (R-49): the right they ended is a right of the old department
 * (`isOldRightOf`). If one fails or is cancelled the old right is open again and the grace has to take it back, so the transfer cannot be closed yet.
 */
export function regrantsPendingOf(
  waiting: readonly WaitingRegrant[],
  transfer: { effectiveOn: BusinessDate; pictureIds: readonly string[] | null },
): number {
  return waiting.filter((grant) =>
    isOldRightOf(transfer, { assignmentId: grant.replacedAssignmentId, effectiveFrom: grant.replacedEffectiveFrom }),
  ).length;
}

/**
 * Whether the system closes the transfer: it is effective with a snapshot, still open, no old right is left to take back,
 * and no pending regrant waits (removed in T-A4).
 */
export function closureDue(transfer: SweptTransfer, left: { openRights: number; pendingRegrants: number }): boolean {
  return revocationDue(transfer) && left.openRights === 0 && left.pendingRegrants === 0;
}

/** What became of one right of the picture when the transfer closes (`REGRANTED`/`TAKEN_OVER` narrowed in T-A6). */
export type RightOutcome = 'REVOKED' | 'ENDED' | 'REGRANTED' | 'TAKEN_OVER';

/**
 * What became of a right of the picture of the transfer (`snapshot_after`): asked for again and granted on the same subscription (R-49), taken over by
 * a departure that was recorded in the grace (`held`: it is still the person's, and now the departure's to take back), taken back by the revocation
 * this transfer opened, or ended some other way (a return, an expiry, a revocation of a departure).
 */
export function rightOutcome(facts: { held: boolean; revoked: boolean; regranted: boolean }): RightOutcome {
  if (facts.regranted) return 'REGRANTED';
  if (facts.held) return 'TAKEN_OVER';

  return facts.revoked ? 'REVOKED' : 'ENDED';
}
