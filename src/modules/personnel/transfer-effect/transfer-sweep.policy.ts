import { compareSeatLockOrder } from '../../../core/seat-lock-order';
import type { BusinessDate } from '../../../core/business-date';
import type { ProvisioningTaskStatus } from '../../licensing/public/licensing.types';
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
 * Whether a seat is still being granted (SPEC 0.10 §14.1): `grantedOn` is null and its latest `GRANT` task is open
 * (`QUEUED`, `RETRY_SCHEDULED`, `IN_PROGRESS`, `FAILED`), or skewed-read (`COMPLETED` while `grantedOn` is still null —
 * treated as granting for this pass so `dueOn` is never computed from a null `grantedOn`). Baseline seats and seats with
 * only `EXTEND` tasks have `null` in `grantStatusOf` and are NOT granting.
 */
function isGranting(
  seat: { assignmentId: string; grantedOn?: BusinessDate | null },
  grantStatusOf?: ReadonlyMap<string, ProvisioningTaskStatus | null>,
): boolean {
  if (!grantStatusOf) return false;
  if (seat.grantedOn !== null && seat.grantedOn !== undefined) return false;
  const status = grantStatusOf.get(seat.assignmentId) ?? null;

  return (
    status === 'QUEUED' ||
    status === 'RETRY_SCHEDULED' ||
    status === 'IN_PROGRESS' ||
    status === 'FAILED' ||
    status === 'COMPLETED'
  );
}

/**
 * The personal rights the system takes back: rights of the old department in the snapshot (`isOldRightOf`), still in force
 * (`validUntil === null`), revocable (not K3), and not currently being granted (`!isGranting`).
 */
export function rightsToTakeBack<
  T extends {
    assignmentId: string;
    subscriptionId: string | null;
    effectiveFrom: BusinessDate;
    grantedOn?: BusinessDate | null;
    validUntil: BusinessDate | null;
    provisioningType: string;
  },
>(
  seats: readonly T[],
  transfer: { effectiveOn: BusinessDate; pictureIds: readonly string[] | null },
  grantStatusOf?: ReadonlyMap<string, ProvisioningTaskStatus | null>,
): T[] {
  return seats
    .filter(
      (seat) =>
        isOldRightOf(transfer, seat) &&
        seat.validUntil === null &&
        isRevocableType(seat.provisioningType) &&
        !isGranting(seat, grantStatusOf),
    )
    .sort(compareSeatLockOrder);
}

/**
 * Rights of the old department in the snapshot that are still being granted (`isOldRightOf`, `validUntil === null`,
 * `isGranting`): not yet revoked, and keeping the transfer open until the `GRANT` task completes or closes as failed (§14.1).
 */
export function grantingRightsOf<
  T extends {
    assignmentId: string;
    effectiveFrom: BusinessDate;
    grantedOn?: BusinessDate | null;
    validUntil: BusinessDate | null;
  },
>(
  seats: readonly T[],
  transfer: { effectiveOn: BusinessDate; pictureIds: readonly string[] | null },
  grantStatusOf: ReadonlyMap<string, ProvisioningTaskStatus | null>,
): T[] {
  return seats.filter(
    (seat) => isOldRightOf(transfer, seat) && seat.validUntil === null && isGranting(seat, grantStatusOf),
  );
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
 * no old right is still being granted (§14.1), and no pending regrant waits (removed in T-A4).
 */
export function closureDue(
  transfer: SweptTransfer,
  left: { openRights: number; grantingRights: number; pendingRegrants: number },
): boolean {
  return revocationDue(transfer) && left.openRights === 0 && left.grantingRights === 0 && left.pendingRegrants === 0;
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
