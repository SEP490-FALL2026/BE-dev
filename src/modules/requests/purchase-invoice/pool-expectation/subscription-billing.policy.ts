/** One subscription line's seat state on the billing day used to compute period invoice expectations. */
export interface BillingLine {
  lineId: string;
  seats: number;
  monthlyUnitPriceMinor: bigint;
  ledgerOpen: boolean;
}

export interface PeriodBilling {
  expectedQuantity: number | null;
  unitPriceOptional: boolean;
  comparesOriginalPrice: boolean;
}

const hasMultiplePrices = (lines: readonly { monthlyUnitPriceMinor: bigint }[]): boolean =>
  new Set(lines.map((line) => line.monthlyUnitPriceMinor)).size >= 2;

/** Computes expected quantity, whether unit price may be omitted, and whether the subscription's original price applies (SPEC M1). */
export function periodBillingOf(
  selected: readonly BillingLine[],
  live: readonly { monthlyUnitPriceMinor: bigint }[],
  periodQuantity: number | null,
): PeriodBilling {
  if (selected.length === 0) {
    return { expectedQuantity: periodQuantity, unitPriceOptional: false, comparesOriginalPrice: true };
  }
  const hasUnopened = selected.some((line) => !line.ledgerOpen);
  if (hasUnopened && live.length <= 1) {
    return { expectedQuantity: periodQuantity, unitPriceOptional: false, comparesOriginalPrice: true };
  }
  const comparesOriginalPrice = !hasMultiplePrices(live);
  if (hasUnopened) {
    return {
      expectedQuantity: null,
      unitPriceOptional: hasMultiplePrices(selected),
      comparesOriginalPrice,
    };
  }

  return {
    expectedQuantity: selected.reduce((sum, line) => sum + line.seats, 0),
    unitPriceOptional: hasMultiplePrices(selected.filter((line) => line.seats > 0)),
    comparesOriginalPrice,
  };
}
