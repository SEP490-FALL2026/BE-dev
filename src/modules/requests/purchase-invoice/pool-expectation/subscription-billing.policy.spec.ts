import { periodBillingOf, type BillingLine } from './subscription-billing.policy';

const line = (id: string, seats: number, price: bigint, ledgerOpen = true): BillingLine => ({
  lineId: id,
  seats,
  monthlyUnitPriceMinor: price,
  ledgerOpen,
});

describe('periodBillingOf (SPEC M1)', () => {
  it('returns periodQuantity and keeps unitPrice required when selected is empty', () => {
    expect(periodBillingOf([], [{ monthlyUnitPriceMinor: 500_000n }], 5)).toEqual({
      expectedQuantity: 5,
      unitPriceOptional: false,
      comparesOriginalPrice: true,
    });
  });

  it('uses periodQuantity when a selected line ledger is not open and the subscription has only one live line', () => {
    expect(
      periodBillingOf([line('l1', 7, 500_000n, false)], [{ monthlyUnitPriceMinor: 500_000n }], 5),
    ).toEqual({
      expectedQuantity: 5,
      unitPriceOptional: false,
      comparesOriginalPrice: true,
    });
  });

  it('VD-M1s: returns null expectedQuantity when a selected line ledger is not open and there are multiple live lines', () => {
    expect(
      periodBillingOf(
        [line('l1', 5, 500_000n, true), line('l2', 5, 800_000n, false)],
        [{ monthlyUnitPriceMinor: 500_000n }, { monthlyUnitPriceMinor: 800_000n }],
        10,
      ),
    ).toEqual({
      expectedQuantity: null,
      unitPriceOptional: true,
      comparesOriginalPrice: false,
    });
  });

  it('VD-M1a & VD-M1e & VD-M1h: sums open ledger seats, sets unitPriceOptional only when priced lines with seats > 0 differ, and compares original price only when all live lines share one price', () => {
    // 5 Standard + 5 Premium -> optional, no original price compare
    expect(
      periodBillingOf(
        [line('std', 5, 500_000n), line('pre', 5, 800_000n)],
        [{ monthlyUnitPriceMinor: 500_000n }, { monthlyUnitPriceMinor: 800_000n }],
        10,
      ),
    ).toEqual({
      expectedQuantity: 10,
      unitPriceOptional: true,
      comparesOriginalPrice: false,
    });

    // Single line selected (Premium only) on mixed subscription -> required unitPrice, no original price compare
    expect(
      periodBillingOf(
        [line('pre', 5, 800_000n)],
        [{ monthlyUnitPriceMinor: 500_000n }, { monthlyUnitPriceMinor: 800_000n }],
        10,
      ),
    ).toEqual({
      expectedQuantity: 5,
      unitPriceOptional: false,
      comparesOriginalPrice: false,
    });

    // Mixed live lines, but one type has 0 seats on billing day -> unitPrice required, still no original price compare (SPEC M1 rule 5)
    expect(
      periodBillingOf(
        [line('std', 5, 500_000n), line('pre', 0, 800_000n)],
        [{ monthlyUnitPriceMinor: 500_000n }, { monthlyUnitPriceMinor: 800_000n }],
        5,
      ),
    ).toEqual({
      expectedQuantity: 5,
      unitPriceOptional: false,
      comparesOriginalPrice: false,
    });
  });
});
