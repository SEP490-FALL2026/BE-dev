/**
 * `KPI-3` of a plan priced per seat, in percent to one decimal (`QĐ-109d`): the seats with activity in the last 30 days over the seats its
 * subscriptions bought. None when nothing was bought (no ratio to give).
 */
export function kpi3Percent(activeSeats: number, purchasedSeats: number): number | null {
  if (purchasedSeats <= 0) return null;

  return Math.round((activeSeats * 1000) / purchasedSeats) / 10;
}
