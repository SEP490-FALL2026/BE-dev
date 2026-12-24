import { lineMonthPrice } from './line-month-price.policy';

describe('lineMonthPrice', () => {
  const line = { id: 'line-1', monthlyUnitPriceMinor: 120_000n };

  it('VD-10c uses the month snapshot when the current unit price differs', () => {
    expect(lineMonthPrice({ ...line, monthlyUnitPriceMinor: 310_000n }, new Map([[line.id, 300_000n]]))).toBe(300_000n);
  });

  it.each([
    { prices: new Map([['line-1', 100_000n]]), expected: 100_000n },
    { prices: new Map([['line-1', 0n]]), expected: 0n },
    { prices: new Map([['another-line', 100_000n]]), expected: 120_000n },
  ])('selects month price or current fallback: $expected', ({ prices, expected }) => {
    expect(lineMonthPrice(line, prices)).toBe(expected);
  });
});
