/** 20 % of the reserve Finance set: the most a request (with the other live items of its ticket, `D31-29`) may take from it, judged on the first check only (Owner 03/12, Q-9 = B). */
export const RESERVE_DRAW_CAP_PERCENT = 20n;

/** What a request takes from the reserve: how far it (with the other live items of its ticket) is over the base, never more than their cost. */
export const reserveDrawOf = (ticketCostMinor: bigint, overBaseMinor: bigint): bigint =>
  ticketCostMinor < overBaseMinor ? ticketCostMinor : overBaseMinor;

/** The cap, rounded down to the minor unit: comparing a whole draw with it is the same as comparing with the exact 20 %. */
export const reserveDrawCapOf = (reserveMinor: bigint): bigint => (reserveMinor * RESERVE_DRAW_CAP_PERCENT) / 100n;

export const isOverReserveDrawCap = (drawMinor: bigint, reserveMinor: bigint): boolean =>
  drawMinor > reserveDrawCapOf(reserveMinor);
