import type { BusinessDate } from './business-date';

/**
 * Latest `closedOn` when the subscription has >=1 non-REMOVED line and every non-REMOVED line is closed; null otherwise (F-4, S2.2, M-L2-3).
 */
export function endsOnOfSubscriptionLines(
  lines: readonly { closedOn: BusinessDate | null; closedReason: string | null }[],
): BusinessDate | null {
  const kept = lines.filter((line) => line.closedReason !== 'REMOVED');
  if (kept.length === 0) return null;
  let latest: BusinessDate | null = null;
  for (const line of kept) {
    if (line.closedOn === null) return null;
    if (latest === null || line.closedOn > latest) latest = line.closedOn;
  }

  return latest;
}
