import type { BusinessDate } from '../../../core/business-date';
import type { TaxEstimate } from '../../../core/money/tax-estimate';
import type { ScaledRate } from '../../../core/money/rate';

export interface CurrencyRecord {
  code: string;
  name: string;
  /** Minor digits of the currency: 0 for VND, 2 for USD (ADR-0007). */
  minorUnit: number;
}

/**
 * What a money value was worth in the reporting currency when it was recorded; frozen, never recomputed (INV-04). Every amount is in the
 * reporting currency (`QĐ-111an`), so the snapshot is always the one of the same currency: rate 1, `SAME_CURRENCY`, no rate row.
 */
export interface ConversionSnapshot {
  rate: ScaledRate;
  rateDate: BusinessDate;
  rateSource: 'SAME_CURRENCY';
  reportingAmountMinor: bigint;
  reportingCurrency: string;
  exchangeRateId: null;
}

// The tax profile shapes other modules read (the catalog vendor routes), as the public surface of the module.
export type TaxGroup = 'T1' | 'T2' | 'T3';
export type TaxPayer = 'VENDOR_COLLECTS' | 'BUYER_REMITS';
export type TaxEstimateBasis = 'PROFILE' | 'NO_PROFILE';
export interface TaxLineInput {
  taxType: string;
  ratePercent: string;
  deductible: boolean;
}
export interface TaxLineView {
  taxType: string;
  ratePercent: string;
  deductible: boolean;
  payer: TaxPayer;
}
/** A profile as it is answered: rates as percentages, the payer each line implies, who declared it and when. */
export interface TaxProfileView {
  group: TaxGroup;
  lines: TaxLineView[];
  version: number;
  declaredBy: string;
  declaredAt: Date;
}
/** The estimate by a declared profile: the group of the profile and every amount. */
export interface ProfileTaxEstimate extends TaxEstimate {
  basis: 'PROFILE';
  group: TaxGroup;
}
/**
 * A vendor with no profile is not estimated by a guessed profile (Owner 02/12/2026, replaces part of `QĐ-60b`) and answers zero
 * tax (Owner 03/12/2026): no group, no lines, every tax amount 0, `estimatedCostMinor` equal to the price before tax.
 */
export interface NoProfileTaxEstimate extends TaxEstimate {
  basis: 'NO_PROFILE';
  group: null;
}
/** Discriminated by `basis`: narrow on it before reading an amount. */
export type TaxEstimateResult = ProfileTaxEstimate | NoProfileTaxEstimate;

export type ExchangeRateSource = 'MANUAL' | 'VCB';

export interface ExchangeRateView {
  id: string;
  currency: string;
  rateDate: BusinessDate;
  rate: string;
  source: ExchangeRateSource;
}

export interface RecordExchangeRateInput {
  organizationId: string;
  currency: string;
  rateDate: BusinessDate;
  rate: string;
}
