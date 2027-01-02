import type { BusinessDate } from '../../../core/business-date';

/** Facts of a subscription period needed to judge whether access may be suspended by the vendor (SPEC N7). */
export interface VendorSuspensionFacts {
  status: 'DRAFT' | 'ACTIVE';
  kind: 'TERM' | 'PERPETUAL';
  autoRenew: boolean;
  renewalDate: BusinessDate | null;
  endDate: BusinessDate | null;
  renewedById: string | null;
  outcomeRecorded: boolean;
}

/**
 * Pure rule for `suspendedByVendor` (SPEC N7):
 * true iff the subscription is ACTIVE & TERM, does NOT auto-renew, `today` is strictly after `renewalDate`
 * (or `endDate` when `renewalDate` is null), has no successor period yet, and has no renewal outcome recorded.
 */
export function isSuspendedByVendor(facts: VendorSuspensionFacts, today: BusinessDate): boolean {
  if (facts.status !== 'ACTIVE' || facts.kind !== 'TERM') return false;
  if (facts.autoRenew) return false;
  const dueDate = facts.renewalDate ?? facts.endDate;
  if (dueDate === null || today <= dueDate) return false;
  if (facts.renewedById !== null || facts.outcomeRecorded) return false;

  return true;
}

/** True when an assignment is currently held on `today`: started, not ended, and neither failed nor cancelled. */
export function isAssignmentHeldOn(
  assignment: {
    effectiveFrom: BusinessDate;
    validUntil: BusinessDate | null;
    failedAt?: Date | null;
    cancelledAt?: Date | null;
  },
  today: BusinessDate,
): boolean {
  if (assignment.failedAt != null || assignment.cancelledAt != null) return false;
  if (assignment.effectiveFrom > today) return false;
  if (assignment.validUntil !== null && assignment.validUntil <= today) return false;

  return true;
}
