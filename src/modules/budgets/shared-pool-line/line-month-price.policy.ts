import type { SubscriptionLineRecord } from '../../catalog/public/seat-ledger.api';

export function lineMonthPrice(
  line: Pick<SubscriptionLineRecord, 'id' | 'monthlyUnitPriceMinor'>,
  prices: ReadonlyMap<string, bigint>,
): bigint {
  return prices.get(line.id) ?? line.monthlyUnitPriceMinor;
}
