import { remainingOfSlice } from '../../src/modules/budgets/commitment/month/commitment-month.policy';
import { commitmentApplication } from '../../src/modules/budgets/seat-month/seat-month.policy';

/** Adapts a test slice to the allocation policy used by the seat-month writer. */
export function allocationOf(slice: {
  amountMinor: bigint;
  shareMinor: bigint;
  appliedMinor: bigint;
  releasedMinor: bigint;
}): { appliedMinor: bigint; unallocatedMinor: bigint } {
  const amountMinor = slice.amountMinor > 0n ? slice.amountMinor : 0n;
  const appliedMinor = commitmentApplication({
    amountMinor,
    heldMinor: slice.shareMinor,
    sameCostCenter: true,
    sliceRemainingMinor: remainingOfSlice(slice),
  });
  return { appliedMinor, unallocatedMinor: amountMinor - appliedMinor };
}
