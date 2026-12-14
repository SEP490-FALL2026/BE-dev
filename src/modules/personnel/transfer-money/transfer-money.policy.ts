/** Money amount by currency in minor units as string, matching transfer preview and snapshot wire format. */
export interface MoneyMinor {
  currency: string;
  amountMinor: string;
}

/** Three-line money-back breakdown shown on transfer impact preview (SPEC 1.7 §4.1.3). */
export interface TransferMoneyBack {
  cancelledRequests: MoneyMinor[];
  unusedRightMonths: MoneyMinor[];
  total: MoneyMinor[];
}

/** Three-line money-back breakdown shown on transfer history detail; legacy snapshots without `requestsReleased` have null for cancelledRequests and total (SPEC 1.7 §4.1.4). */
export interface TransferHistoryMoneyBack {
  cancelledRequests: MoneyMinor[] | null;
  unusedRightMonths: MoneyMinor[];
  total: MoneyMinor[] | null;
}

/** Adds two currency-keyed minor-unit lists, sorting deterministically by currency and dropping non-positive totals. */
export function sumMoneyByCurrency(a: readonly MoneyMinor[], b: readonly MoneyMinor[]): MoneyMinor[] {
  const totals = new Map<string, bigint>();
  for (const item of [...a, ...b]) {
    const amount = BigInt(item.amountMinor);
    if (amount <= 0n) continue;
    totals.set(item.currency, (totals.get(item.currency) ?? 0n) + amount);
  }

  return [...totals.entries()]
    .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
    .map(([currency, amount]) => ({ currency, amountMinor: amount.toString() }));
}

/** Grant lifecycle stage displayed per open request on transfer preview (SPEC 1.7 §4.5). */
export type TransferGrantStage = 'NOT_APPROVED' | 'WAITING_GRANT' | 'GRANTING' | 'DONE';

/** Summary counters of open requests on transfer preview (SPEC 1.7 §4.5.2, FB-19). */
export interface TransferGrantSummary {
  notApproved: number;
  waitingGrant: number;
  granting: number;
  willCancel: number;
  itCheck: number;
}

/** Counts grant stages across open requests to cancel and provisioning in-flight requests. */
export function grantSummaryOf(
  openRequestsToCancel: readonly { grantStage: TransferGrantStage }[],
  provisioningInFlight: readonly { grantStage: TransferGrantStage }[],
): TransferGrantSummary {
  const all = [...openRequestsToCancel, ...provisioningInFlight];
  return {
    notApproved: all.filter((item) => item.grantStage === 'NOT_APPROVED').length,
    waitingGrant: all.filter((item) => item.grantStage === 'WAITING_GRANT').length,
    granting: all.filter((item) => item.grantStage === 'GRANTING').length,
    willCancel: openRequestsToCancel.length,
    itCheck: provisioningInFlight.length,
  };
}

/** Builds the three-line money-back summary for a transfer preview. */
export function previewMoneyBackOf(
  cancelledRequests: readonly MoneyMinor[],
  unusedRightMonths: readonly MoneyMinor[],
): TransferMoneyBack {
  const cancelled = [...cancelledRequests];
  const unused = [...unusedRightMonths];

  return {
    cancelledRequests: cancelled,
    unusedRightMonths: unused,
    total: sumMoneyByCurrency(cancelled, unused),
  };
}

/** Builds the three-line money-back summary for transfer history (`GET /department-transfers/:id`), returning null before effective or in minimal IT Admin view. */
export function historyMoneyBackOf(
  snapshotBefore: { commitmentsReleased: readonly MoneyMinor[]; requestsReleased?: readonly MoneyMinor[] } | null,
  fullAccess: boolean,
): TransferHistoryMoneyBack | null {
  if (!fullAccess || snapshotBefore === null) return null;
  const unusedRightMonths = [...snapshotBefore.commitmentsReleased];
  if (snapshotBefore.requestsReleased === undefined) {
    return { cancelledRequests: null, unusedRightMonths, total: null };
  }
  const cancelledRequests = [...snapshotBefore.requestsReleased];

  return {
    cancelledRequests,
    unusedRightMonths,
    total: sumMoneyByCurrency(cancelledRequests, unusedRightMonths),
  };
}
