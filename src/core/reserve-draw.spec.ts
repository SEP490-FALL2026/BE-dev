import { isOverReserveDrawCap, RESERVE_DRAW_CAP_PERCENT, reserveDrawCapOf, reserveDrawOf } from './reserve-draw';

describe('the part of the reserve a request takes, and its cap (budget-lite H2, Owner 03/12)', () => {
  it('is how far the cost is over the base, never more than the cost with the other live items of the ticket', () => {
    expect(reserveDrawOf(12n, 2n)).toBe(2n);
    // Case g: this item 2 and another live ticket item 13, over what is left of the base by 5.
    expect(reserveDrawOf(15n, 5n)).toBe(5n);
    expect(reserveDrawOf(2n, 5n)).toBe(2n);
  });

  it('caps at 20 % of the reserve, rounded down to the minor unit', () => {
    expect(RESERVE_DRAW_CAP_PERCENT).toBe(20n);
    expect(reserveDrawCapOf(20_000_000n)).toBe(4_000_000n);
    expect(reserveDrawCapOf(20_000_003n)).toBe(4_000_000n);
    expect(reserveDrawCapOf(0n)).toBe(0n);
  });

  it('is over only when it is more than the cap', () => {
    expect(isOverReserveDrawCap(4_000_000n, 20_000_003n)).toBe(false);
    expect(isOverReserveDrawCap(4_000_001n, 20_000_003n)).toBe(true);
    expect(isOverReserveDrawCap(1n, 0n)).toBe(true);
  });
});
