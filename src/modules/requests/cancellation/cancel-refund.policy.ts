import type { LineState } from '../access-request/group-request.types';
import { holdsMoney } from '../group-request/group-withdrawal.policy';

export interface CancelRefundItem {
  requestId: string;
  line: boolean;
  state: string;
}

export interface CancelRefundLineAmount {
  amountMinor: bigint;
  currency: string;
}

export interface CancelRefundFacts {
  heldByRequest: ReadonlyMap<string, readonly { currency: string; heldMinor: bigint }[]>;
  lineAmountsByRequest: ReadonlyMap<string, readonly CancelRefundLineAmount[]>;
}

export interface CancelRefundAmount {
  requestId: string;
  currency: string;
  heldMinor: bigint;
}

/**
 * Pure calculation of what cancelling one open request or one group line gives back to the budget (SPEC 1.7 §4.1.2, D13-36).
 * Shared by transfer preview and departure preview: whole requests return their held commitments; group lines return
 * the planned release of that line when `holdsMoney(line.state)` is true.
 */
export function cancelRefundOf(item: CancelRefundItem, facts: CancelRefundFacts): CancelRefundAmount[] {
  if (!item.line) {
    return (facts.heldByRequest.get(item.requestId) ?? [])
      .filter((entry) => entry.heldMinor > 0n)
      .map((entry) => ({ requestId: item.requestId, currency: entry.currency, heldMinor: entry.heldMinor }));
  }

  if (!holdsMoney(item.state as LineState)) return [];
  const rows = facts.lineAmountsByRequest.get(item.requestId) ?? [];
  const byCurrency = new Map<string, bigint>();
  for (const { amountMinor, currency } of rows) {
    if (amountMinor > 0n) byCurrency.set(currency, (byCurrency.get(currency) ?? 0n) + amountMinor);
  }

  return [...byCurrency.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([currency, heldMinor]) => ({ requestId: item.requestId, currency, heldMinor }));
}
