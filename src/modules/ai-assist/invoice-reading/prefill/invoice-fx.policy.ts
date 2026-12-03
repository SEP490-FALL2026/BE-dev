import { Prisma } from '../../../../generated/prisma/client';

/**
 * Converts an original-currency amount to integer VND using Decimal arithmetic and ROUND_HALF_UP per field (SPEC §3.6(5), R2-M4).
 * Formula: round(amountOriginal * rate * (1 + cardFeeBp / 10000))
 */
export function convertToVnd(
  amountOriginal: string | Prisma.Decimal,
  rate: string | Prisma.Decimal,
  _minorUnit: number,
  cardFeeBp = 0,
): string {
  const original = new Prisma.Decimal(amountOriginal);
  const fxRate = new Prisma.Decimal(rate);
  const feeMultiplier = new Prisma.Decimal(1).plus(new Prisma.Decimal(cardFeeBp).div(10_000));
  return original.times(fxRate).times(feeMultiplier).toDecimalPlaces(0, Prisma.Decimal.ROUND_HALF_UP).toFixed(0);
}
