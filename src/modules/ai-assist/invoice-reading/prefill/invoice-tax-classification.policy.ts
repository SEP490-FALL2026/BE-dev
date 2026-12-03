import type { PrefillTax } from './invoice-prefill.types';

export interface RawTaxLineInput {
  label: string | null;
  ratePercent: string | null;
  amountOriginal: string;
  amountVnd: string | null;
}

/**
 * Classifies extracted invoice tax lines (SPEC §3.5, Owner round 4 / R3-I5):
 * EVERY tax read from an invoice defaults to non-deductible (`deductible: false`, `basis: 'SAFE_DEFAULT'`,
 * `review: 'CHECK'`, reason `TAX_NOT_DEDUCTIBLE_DEFAULT`). Never reads vendor tax profile.
 */
export function classifyTaxes(lines: readonly RawTaxLineInput[]): PrefillTax[] {
  return lines.map((line) => ({
    label: line.label,
    ratePercent: line.ratePercent,
    amountOriginal: line.amountOriginal,
    amountVnd: line.amountVnd,
    deductible: false,
    basis: 'SAFE_DEFAULT',
    review: 'CHECK',
  }));
}
