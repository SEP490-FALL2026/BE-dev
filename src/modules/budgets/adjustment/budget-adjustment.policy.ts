import type {
  AdjustmentRequestDirection,
  AdjustmentShape,
  AdjustmentVerdict,
  CostCenterPosition,
  RequestMismatch,
  ShapeRefusal,
} from './budget-adjustment.types';

/**
 * The rules of an adjustment of the budget in the year (`QĐ-111ag`, `QĐ-111bh`; R-36, R-40, C-1), as pure functions of figures in dong. An adjustment adds to or
 * takes from the base of a Cost Center and leaves its reserve as it is; the Cost Centers together never hold more than the annual ceiling less the reserve of the
 * shared pool, and a Cost Center is never taken below what it will spend.
 */

/** Whether the active and historical kinds are made as they are meant: which Cost Center each one names, and that only a transfer has a reason and every amount is above nothing. */
export function shapeRefusalOf(shape: AdjustmentShape): ShapeRefusal | null {
  if (shape.amountMinor <= 0n) return 'AMOUNT_NOT_POSITIVE';
  const gives = ['TRANSFER', 'RETURN', 'TO_SHARED_POOL'].includes(shape.kind);
  const receives = ['TRANSFER', 'SUPPLEMENT', 'FROM_SHARED_POOL'].includes(shape.kind);

  return (
    sideRefusal(gives, shape.fromCostCenterId, 'FROM_REQUIRED', 'FROM_NOT_ALLOWED') ??
    sideRefusal(receives, shape.toCostCenterId, 'TO_REQUIRED', 'TO_NOT_ALLOWED') ??
    (shape.fromCostCenterId !== null && shape.fromCostCenterId === shape.toCostCenterId ? 'SAME_COST_CENTER' : null) ??
    (shape.transferReason !== null && shape.kind !== 'TRANSFER' ? 'TRANSFER_REASON_NOT_ALLOWED' : null)
  );
}

/** A side of the adjustment (the Cost Center that gives, or the one that receives) is named exactly when the kind has that side. */
function sideRefusal(
  has: boolean,
  costCenterId: string | null,
  required: ShapeRefusal,
  notAllowed: ShapeRefusal,
): ShapeRefusal | null {
  if (has) return costCenterId === null ? required : null;

  return costCenterId === null ? null : notAllowed;
}

/**
 * What of the annual ceiling is not allocated (`R-36`): the ceiling less the reserve of the shared pool less the effective budget (base and reserve) of every Cost
 * Center. Never below nothing, so a ceiling that was set under what is allocated reads as nothing left.
 */
export function unallocatedOf(input: {
  annualCeilingMinor: bigint;
  sharedPoolReserveMinor: bigint | null;
  allocatedMinor: bigint;
}): bigint {
  const left = input.annualCeilingMinor - (input.sharedPoolReserveMinor ?? 0n) - input.allocatedMinor;

  return left > 0n ? left : 0n;
}

/**
 * Whether the adjustment may be made on the figures of now. A supplement and a reduction of the ceiling come out of what is not allocated. A return and the
 * source of a transfer must leave the Cost Center with the base after the adjustment not below its forecast of the end of
 * the year (`QĐ-116ao`, `R-40`: the forecast already holds what was spent, so spent is never added to it again; the reserve does not count toward the floor). A transfer made because the department changed its Cost
 * Center (`COST_CENTER_CHANGE`) has no such floor, and moves what is left, the effective budget less what was used (`QĐ-111bh`, `US-06-20` AC-10: the old Cost Center keeps
 * exactly what it used, never less, so that what was spent and what is held is not left without a budget and the two Cost Centers never hold more than the old one did). No
 * Cost Center gives more than its base, and a Cost Center with no budget gives nothing.
 */
export function judgeAdjustment(input: {
  shape: AdjustmentShape;
  unallocatedMinor: bigint;
  /** The Cost Center that gives, with its figures now; null when it has no budget of the year. */
  from: CostCenterPosition | null;
  pool: { remainingMinor: bigint; spentMinor: bigint } | null;
}): AdjustmentVerdict {
  const { shape } = input;
  if (shape.kind === 'SUPPLEMENT' || shape.kind === 'CEILING_REDUCTION') {
    return shape.amountMinor > input.unallocatedMinor
      ? {
          kind: 'OVER_UNALLOCATED',
          availableMinor: input.unallocatedMinor,
          overByMinor: shape.amountMinor - input.unallocatedMinor,
        }
      : { kind: 'OK' };
  }
  if (shape.kind === 'FROM_SHARED_POOL') return poolWithdrawal(shape.amountMinor, input.pool);
  const costCenterId = shape.fromCostCenterId as string;
  if (input.from === null) return { kind: 'NO_BUDGET', costCenterId };
  if (shape.amountMinor > input.from.baseMinor) {
    return { kind: 'OVER_BASE', costCenterId, baseMinor: input.from.baseMinor };
  }
  if (shape.kind === 'TRANSFER' && shape.transferReason === 'COST_CENTER_CHANGE') {
    const remainingMinor = input.from.baseMinor + input.from.reserveMinor - input.from.usedMinor;

    return shape.amountMinor > remainingMinor
      ? {
          kind: 'OVER_REMAINING',
          costCenterId,
          remainingMinor: remainingMinor > 0n ? remainingMinor : 0n,
          usedMinor: input.from.usedMinor,
        }
      : { kind: 'OK' };
  }
  const afterMinor = input.from.baseMinor - shape.amountMinor;

  return afterMinor < input.from.forecastMinor
    ? { kind: 'BELOW_FORECAST_FLOOR', costCenterId, floorMinor: input.from.forecastMinor, afterMinor }
    : { kind: 'OK' };
}

function poolWithdrawal(
  amountMinor: bigint,
  pool: { remainingMinor: bigint; spentMinor: bigint } | null,
): AdjustmentVerdict {
  const position = pool ?? { remainingMinor: 0n, spentMinor: 0n };
  return amountMinor > position.remainingMinor ? { kind: 'OVER_POOL_REMAINING', ...position } : { kind: 'OK' };
}

/**
 * Whether a transfer answers the request of a head (budget-review-v2 R2): the same year, and the Cost Center of the request on the side its direction names (it gives in a GIVE,
 * receives in an ASK). The other side and the amount are Finance's to set. Null when it matches.
 */
export function requestMismatchOf(
  request: { year: number; direction: AdjustmentRequestDirection; costCenterId: string },
  transfer: { year: number; fromCostCenterId: string | null; toCostCenterId: string | null },
): RequestMismatch | null {
  if (transfer.year !== request.year) return 'year';
  const field = request.direction === 'GIVE' ? 'fromCostCenterId' : 'toCostCenterId';

  return transfer[field] === request.costCenterId ? null : field;
}
