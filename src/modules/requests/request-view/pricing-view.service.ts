import { Injectable } from '@nestjs/common';
import { DONG, formatAmount } from '../../../core/money/money';
import { calendarMonthsIn, monthsBeginningIn, type TermRun } from '../../../core/term-limit';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { FinanceApi } from '../../finance/public/finance.api';
import type { TaxGroup } from '../../finance/public/finance.types';
import { LicensingPoolStockApi } from '../../licensing/public/licensing-pool-stock.api';
import type { PricingRecord } from '../access-request/access-request.types';
import { monthlyPriceOf } from '../access-request/pricing.policy';
import { vendorChargeUntilRenewalOf } from './vendor-charge.policy';

export interface MoneyView {
  amount: string;
  currency: string;
}

export interface VendorChargeUntilRenewalView {
  until: string;
  amount: MoneyView;
  mode: 'ONE_OFF' | 'MONTHLY';
  tierStepSeats?: number;
}

/** What the request costs as a reader sees it: the amounts written with the minor digits of their currency. */
export interface PricingView {
  status: 'NOT_APPLICABLE' | 'PRICED' | 'MISSING';
  missingReason: 'NO_PRICED_SUBSCRIPTION' | 'CYCLE_UNKNOWN' | 'AMOUNT_TOO_LARGE' | 'AWAITING_QUOTE' | null;
  amount: MoneyView | null;
  unitPrice: MoneyView | null;
  billingCycle: 'MONTHLY' | 'QUARTERLY' | 'ANNUAL' | 'OTHER' | null;
  /** How the price is counted: by the month (`RECURRING`) or once (`ONE_TIME`, a key or a perpetual license). */
  kind: 'RECURRING' | 'ONE_TIME' | null;
  /** The months of the year the amount covers; null for a one-time price, 0 for a right that begins in a later year (`QĐ-109b`). */
  months: number | null;
  /** What one person costs a month, for showing; null for a one-time price. */
  monthlyPrice: MoneyView | null;
  /** The first year of a request to go on using that begins in the year after the day it is judged, shown and never held (`QĐ-109b`). */
  nextYearAmount: MoneyView | null;
}

/**
 * What a request costs by the year as a reader of the request or the preview sees it (`QĐ-111j`, `QĐ-111k`, R-39, R-46), before tax: the
 * months that begin in the year it is judged in, and the part of the year after, which is an estimate: it is kept when the spend is approved and
 * becomes the commitment of 01/01. `months` is the months that have begun by the end of the term, the cut at the end of a contract (`termCutAt`) included;
 * null for a right with no end. A price that is not by the month (a key) or that is missing has no such cost.
 */
/** What is known of the months of a cost by the year: those of this year, of the year after, all that have begun, and the day a contract cut the term. */
export interface CostTerm {
  currentMonths: number | null;
  nextMonths: number | null;
  startedMonths: number | null;
  cutAt: string | null;
}

/** The months of a preview, from the run its time of use would have if it began today: the months that begin this year and the next, and the cut. */
export const costTermOf = (
  run: TermRun,
  year: number,
  currentMonths: number | null,
  provisioningType?: string,
): CostTerm => ({
  currentMonths,
  nextMonths:
    run.end === null
      ? 12
      : provisioningType === 'K2'
        ? calendarMonthsIn({ start: run.start, lastHeldOn: run.end, year: year + 1 })
        : monthsBeginningIn({ start: run.start, end: run.end, year: year + 1 }),
  startedMonths: run.startedMonths,
  cutAt: run.cutAt,
});

export interface CostView {
  currentYear: { year: number; months: number | null; amount: MoneyView };
  nextYear: { from: string; months: number | null; amount: MoneyView; estimate: true } | null;
  /** The last day of the contract when it cut the term short; null when nothing was cut. */
  termCutAt: string | null;
  months: number | null;
}

/**
 * The four numbers a reader sees of the tax on a price (`FR-5.13`, `QĐ-60a`): the price before tax, the tax with the
 * part that is deducted and the part that is a real cost, the cost estimated from them, and what is payable in all. All
 * are estimates. A vendor with no tax profile answers `NO_PROFILE` with zero tax and totals equal to `preTax`; a request
 * with no price (`MISSING`) answers `NO_PRICE` and internal software (`NOT_APPLICABLE`) answers `NOT_APPLICABLE`, both
 * with every amount `"0"` in VND (Owner 03/12/2026).
 */
export interface CostEstimateView {
  label: 'ESTIMATE' | 'NO_PROFILE' | 'NO_PRICE' | 'NOT_APPLICABLE';
  basis: 'PROFILE' | 'NO_PROFILE' | 'NO_PRICE' | 'NOT_APPLICABLE';
  taxGroup: TaxGroup | null;
  preTax: MoneyView;
  tax: MoneyView;
  deductibleTax: MoneyView;
  nonDeductibleTax: MoneyView;
  estimatedCost: MoneyView;
  totalPayable: MoneyView;
}

const ZERO_DONG: MoneyView = { amount: '0', currency: DONG };

const zeroCostEstimate = (flag: 'NO_PRICE' | 'NOT_APPLICABLE'): CostEstimateView => ({
  label: flag,
  basis: flag,
  taxGroup: null,
  preTax: ZERO_DONG,
  tax: ZERO_DONG,
  deductibleTax: ZERO_DONG,
  nonDeductibleTax: ZERO_DONG,
  estimatedCost: ZERO_DONG,
  totalPayable: ZERO_DONG,
});

/** Writes the money and the estimated tax of a request for a reader; one read of the currencies, never one per amount. */
@Injectable()
export class PricingViewService {
  constructor(
    private readonly finance: FinanceApi,
    private readonly poolStock: LicensingPoolStockApi,
  ) {}

  /** Computes `vendorChargeUntilRenewal` at read time when commitment is 12 and `free === 0`. */
  async vendorChargeUntilRenewalOf(planId: string | null): Promise<VendorChargeUntilRenewalView | undefined> {
    if (!planId) return undefined;
    const context = await this.poolStock.getVendorChargeContext(planId);
    if (!context) return undefined;
    const estimate = vendorChargeUntilRenewalOf(context);
    if (!estimate) return undefined;

    return {
      until: estimate.until,
      amount: await this.moneyView({ amountMinor: estimate.amountMinor, currency: DONG }),
      mode: estimate.mode,
      ...(estimate.tierStepSeats !== undefined ? { tierStepSeats: estimate.tierStepSeats } : {}),
    };
  }

  async view(pricing: PricingRecord): Promise<PricingView> {
    const units = await this.minorUnits(pricing.amount?.currency ?? pricing.unitPrice?.currency);
    const money = (value: { amountMinor: bigint; currency: string } | null): MoneyView | null =>
      value && { amount: formatAmount(value.amountMinor, units), currency: value.currency };

    return {
      status: pricing.status,
      missingReason: pricing.missingReason,
      amount: money(pricing.amount),
      unitPrice: money(pricing.unitPrice),
      billingCycle: pricing.billingCycle,
      kind: pricing.kind,
      months: pricing.amountMonths,
      monthlyPrice:
        pricing.kind === 'RECURRING' && pricing.unitPrice
          ? money(
              monthlyPriceOf({
                monthlyPriceMinor: pricing.monthlyPriceMinor,
                unitPrice: pricing.unitPrice,
                billingCycle: pricing.billingCycle,
              }),
            )
          : null,
      nextYearAmount: money(pricing.nextYearAmount),
    };
  }

  /**
   * The cost by the year of a priced request, with the months its time of use has (`QĐ-111j`); null when nothing is priced by the month. `term`
   * is what is known of the months: the run of a preview, or what a request that was sent kept; null shows the amounts and no months.
   */
  async costView(pricing: PricingRecord, term: CostTerm | null): Promise<CostView | null> {
    if (pricing.status !== 'PRICED' || pricing.amount === null || pricing.budgetYear === null) return null;
    if (pricing.kind !== 'RECURRING') return null;
    const year = pricing.budgetYear;
    const months = term ?? { currentMonths: pricing.amountMonths, nextMonths: null, startedMonths: null, cutAt: null };
    const { nextYearAmount } = pricing;

    return {
      currentYear: { year, months: months.currentMonths, amount: await this.moneyView(pricing.amount) },
      nextYear: nextYearAmount && {
        from: `${year + 1}-01-01`,
        months: months.nextMonths,
        amount: await this.moneyView(nextYearAmount),
        estimate: true,
      },
      termCutAt: months.cutAt,
      months: months.startedMonths,
    };
  }

  /** One amount written with the minor digits of its currency. */
  async moneyView(money: { amountMinor: bigint; currency: string }): Promise<MoneyView> {
    return { amount: formatAmount(money.amountMinor, await this.minorUnits(money.currency)), currency: money.currency };
  }

  /**
   * The estimated tax of a request: `NOT_APPLICABLE` for internal software and `NO_PRICE` when unpriced (every amount 0,
   * finance is not called); `NO_PROFILE` with zero tax when a priced request has no vendor or the vendor has no profile.
   * Nothing is stored: the estimate is read again from the profile the vendor has when it is asked for.
   */
  async costEstimate(pricing: PricingRecord, vendorId: string | null, tx?: DbTx): Promise<CostEstimateView> {
    if (pricing.status === 'NOT_APPLICABLE') return zeroCostEstimate('NOT_APPLICABLE');
    if (pricing.status !== 'PRICED' || pricing.amount === null) return zeroCostEstimate('NO_PRICE');

    const net = pricing.amount;
    const units = await this.minorUnits(net.currency);
    const show = (minor: bigint): MoneyView => ({ amount: formatAmount(minor, units), currency: net.currency });
    if (vendorId === null) {
      const preTax = show(net.amountMinor);
      const zero = show(0n);

      return {
        label: 'NO_PROFILE',
        basis: 'NO_PROFILE',
        taxGroup: null,
        preTax,
        tax: zero,
        deductibleTax: zero,
        nonDeductibleTax: zero,
        estimatedCost: preTax,
        totalPayable: preTax,
      };
    }

    const estimate = await this.finance.estimateTax(vendorId, net.amountMinor, tx);

    return {
      label: estimate.basis === 'PROFILE' ? 'ESTIMATE' : 'NO_PROFILE',
      basis: estimate.basis,
      taxGroup: estimate.group,
      preTax: show(net.amountMinor),
      tax: show(estimate.taxMinor),
      deductibleTax: show(estimate.deductibleMinor),
      nonDeductibleTax: show(estimate.nonDeductibleMinor),
      estimatedCost: show(estimate.estimatedCostMinor),
      totalPayable: show(net.amountMinor + estimate.taxMinor),
    };
  }

  private async minorUnits(code: string | undefined): Promise<number> {
    return code ? ((await this.finance.findCurrency(code))?.minorUnit ?? 2) : 2;
  }
}
