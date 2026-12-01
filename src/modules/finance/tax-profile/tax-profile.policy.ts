import { normalizeDisplayName } from '../../../core/display-name';
import { RateMalformedError, RateOutOfRangeError, RateScaleExceededError } from '../../../core/money/money.errors';
import { estimateTax, formatRatePercent, parseRatePercent } from '../../../core/money/tax-estimate';
import { searchKey } from '../../../core/search-key';
import {
  TaxProfileRateInvalidError,
  TaxProfileTaxTypeDuplicateError,
  TaxProfileTaxTypeInvalidError,
  TaxProfileTooManyLinesError,
} from '../public/finance.errors';
import type { TaxEstimateResult, TaxGroup, TaxLineInput, TaxPayer, TaxProfileView } from '../public/finance.types';
import type { TaxLineRecord, TaxProfileContent, TaxProfileVersion } from './tax-profile.types';

export const MAX_TAX_TYPE_LENGTH = 100;
export const MAX_LINES = 20;

/**
 * Who pays the tax, which follows from the group and is never typed in (`QĐ-60b`): the buyer remits it for T2; for T1 and
 * T3 the vendor collects it on the document.
 */
export function payerOfGroup(group: TaxGroup): TaxPayer {
  return group === 'T2' ? 'BUYER_REMITS' : 'VENDOR_COLLECTS';
}

/**
 * The tax on a price before tax by the profile a vendor declared. A vendor with no profile is not estimated at all
 * (Owner 02/12/2026, replaces part of `QĐ-60b`: the default T2 profile is gone): the answer says `NO_PROFILE` with no
 * group, no lines and no tax amounts, so a reader never takes a guess for the vendor's tax.
 */
export function estimateByProfile(current: TaxProfileContent | null, netMinor: bigint): TaxEstimateResult {
  if (!current) {
    // No tax is estimated, but the price is still judged as before: a negative or too large one is `MONEY_OUT_OF_RANGE`.
    estimateTax(netMinor, []);

    return {
      basis: 'NO_PROFILE',
      group: null,
      lines: [],
      taxMinor: null,
      deductibleMinor: null,
      nonDeductibleMinor: null,
      estimatedCostMinor: null,
    };
  }

  return { ...estimateTax(netMinor, current.lines), basis: 'PROFILE', group: current.group };
}

/**
 * The lines as they are kept: names trimmed with blanks collapsed (1 to 100 characters, none twice ignoring case and
 * accents), rates read as hundredths of a percent, at most twenty. An empty list is a vendor not subject to tax.
 */
export function cleanTaxLines(lines: readonly TaxLineInput[]): TaxLineRecord[] {
  if (lines.length > MAX_LINES) throw new TaxProfileTooManyLinesError();

  const seen = new Set<string>();

  return lines.map((line) => {
    const taxType = normalizeDisplayName(line.taxType);
    if (taxType.length < 1 || taxType.length > MAX_TAX_TYPE_LENGTH) throw new TaxProfileTaxTypeInvalidError();
    const key = searchKey(taxType);
    if (seen.has(key)) throw new TaxProfileTaxTypeDuplicateError();
    seen.add(key);

    return { taxType, rateBp: readRate(taxType, line.ratePercent), deductible: line.deductible };
  });
}

function readRate(taxType: string, ratePercent: string): number {
  try {
    return parseRatePercent(ratePercent);
  } catch (error) {
    if (
      error instanceof RateMalformedError ||
      error instanceof RateScaleExceededError ||
      error instanceof RateOutOfRangeError
    ) {
      throw new TaxProfileRateInvalidError(taxType);
    }
    throw error;
  }
}

/** True when two profiles have the same group and the same lines in the same order (names compared ignoring case). */
export function sameProfile(a: TaxProfileContent, b: TaxProfileContent): boolean {
  return (
    a.group === b.group &&
    a.lines.length === b.lines.length &&
    a.lines.every((line, index) => {
      const other = b.lines[index];

      return (
        searchKey(line.taxType) === searchKey(other.taxType) &&
        line.rateBp === other.rateBp &&
        line.deductible === other.deductible
      );
    })
  );
}

/** The profile as it is answered: rates as percentages, each line with the payer its group implies. */
export function toProfileView(version: TaxProfileVersion): TaxProfileView {
  const payer = payerOfGroup(version.group);

  return {
    group: version.group,
    lines: version.lines.map((line) => ({
      taxType: line.taxType,
      ratePercent: formatRatePercent(line.rateBp),
      deductible: line.deductible,
      payer,
    })),
    version: version.version,
    declaredBy: version.declaredByAppUserId,
    declaredAt: version.declaredAt,
  };
}
