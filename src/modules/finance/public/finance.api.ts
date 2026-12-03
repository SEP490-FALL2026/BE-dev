import { Injectable } from '@nestjs/common';
import { isBusinessDate, type BusinessDate } from '../../../core/business-date';
import { parseDecimalAmount, type Money } from '../../../core/money/money';
import { withMoneyPath } from '../../../core/money/money-path';
import { CurrencyNotSupportedError } from '../../../core/money/money.errors';
import { RATE_DECIMALS, type ScaledRate } from '../../../core/money/rate';
import { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { CurrencyService } from '../currency/currency.service';
import { ExchangeRateRepo } from '../exchange-rate/exchange-rate.repo';
import { ExchangeRateSyncService, type NonWorkingDatesReader } from '../exchange-rate/exchange-rate-sync.service';
export type { NonWorkingDatesReader };
import type {
  ConversionSnapshot,
  CurrencyRecord,
  ExchangeRateSource,
  ExchangeRateView,
  RecordExchangeRateInput,
  TaxEstimateResult,
  TaxGroup,
  TaxLineInput,
} from './finance.types';
import { TaxProfileService } from '../tax-profile/tax-profile.service';

const RATE_ONE: ScaledRate = 10n ** BigInt(RATE_DECIMALS);

/**
 * The finance facade other modules use. Money is read and frozen here and nowhere else (ADR-0007): a caller hands
 * in text and gets minor units, and hands in minor units and gets a frozen snapshot — it never does the arithmetic.
 */
@Injectable()
export class FinanceApi {
  constructor(
    private readonly currencies: CurrencyService,
    private readonly organizationReads: OrganizationReadApi,
    private readonly taxProfiles: TaxProfileService,
    private readonly exchangeRates: ExchangeRateRepo,
    private readonly exchangeRateSync: ExchangeRateSyncService,
  ) {}

  findCurrency(code: string, tx?: DbTx): Promise<CurrencyRecord | null> {
    return this.currencies.find(code, tx);
  }

  /**
   * Reads `{ amount: "1200.50", currency: "USD" }` into minor units with the minor digits of that currency. Throws
   * CurrencyNotSupportedError, and the money errors of `core/money` for a malformed, over-precise or too large amount;
   * each carries `path`, where the money object sits in the request body (`unitPrice`, `lines.2.amount`), for the answer to point at.
   * A negative amount is read as such: a caller whose field is `>= 0` (unit price, ADR-0007) checks the sign itself.
   */
  parseMoney(input: { amount: string; currency: string }, path: string, tx?: DbTx): Promise<Money> {
    return withMoneyPath(path, async () => {
      const currency = await this.currencies.find(input.currency, tx);
      if (!currency) throw new CurrencyNotSupportedError(input.currency);

      return { amountMinor: parseDecimalAmount(input.amount, currency.minorUnit), currency: currency.code };
    });
  }

  /**
   * What `money` is worth in the organization's reporting currency on `rateDate`, frozen for the caller to store. Every amount is in the
   * reporting currency, dong (`QĐ-111an`, ADR-0007 as amended), so the snapshot is always the one of the same currency: rate 1,
   * `SAME_CURRENCY`, no rate row. Nothing converts: money in any other currency is a programming error of the caller, not an answer.
   */
  async snapshotMoney(tx: DbTx, money: Money, rateDate: BusinessDate): Promise<ConversionSnapshot> {
    if (!isBusinessDate(rateDate)) throw new RangeError('The rate date is not a business date');
    // Held shared until the caller commits: the reporting currency read here is still the one when the snapshot is stored.
    const organization = await this.organizationReads.getOrganizationShared(tx);
    if (!organization) throw new Error('Money was frozen before installation');
    if (money.currency !== organization.reportingCurrency) {
      throw new Error(
        `Money in ${money.currency} cannot be frozen: nothing converts, and the reporting currency ${organization.reportingCurrency} is the only one.`,
      );
    }

    return {
      rate: RATE_ONE,
      rateDate,
      rateSource: 'SAME_CURRENCY',
      reportingAmountMinor: money.amountMinor,
      reportingCurrency: money.currency,
      exchangeRateId: null,
    };
  }

  /**
   * The estimated tax on a price before tax, split into the deductible part and the real cost, from the vendor's tax
   * profile. A vendor with none is not estimated: `basis` is `NO_PROFILE`, `group` null and every tax amount 0 (Owner
   * 02/12/2026 and 03/12/2026, replaces part of `QĐ-60b`). An estimate for display: the system does not compute a tax payable or decide
   * a deduction.
   */
  estimateTax(vendorId: string, netMinor: bigint, tx?: DbTx): Promise<TaxEstimateResult> {
    return this.taxProfiles.estimate(vendorId, netMinor, tx);
  }

  /** `estimateTax` for many prices in one read of the profiles of their vendors, in the order given. */
  estimateTaxMany(items: readonly { vendorId: string; netMinor: bigint }[], tx?: DbTx): Promise<TaxEstimateResult[]> {
    return this.taxProfiles.estimateMany(items, tx);
  }

  /**
   * The tax profile of a vendor as answered: `DECLARED` with the newest declaration, or `MISSING` with none (no default
   * profile stands in for it). The vendor itself is the caller's to check (it is a catalog table).
   */
  taxProfileOf(vendorId: string): ReturnType<TaxProfileService['view']> {
    return this.taxProfiles.view(vendorId);
  }

  /**
   * Records the tax profile Finance declares for a vendor, as a new version when it differs from the current one,
   * with its audit event in the same transaction. Throws the tax line errors of `finance.errors` and
   * TaxProfileVendorNotFoundError. The caller checks that the actor may declare (the Finance role).
   */
  declareTaxProfile(
    actor: AuthenticatedPrincipal,
    vendorId: string,
    input: { group?: TaxGroup; lines: TaxLineInput[] },
  ): ReturnType<TaxProfileService['declare']> {
    return this.taxProfiles.declare(actor, vendorId, input);
  }

  taxProfileHistory(
    vendorId: string,
    query: { page: number; pageSize: number },
  ): ReturnType<TaxProfileService['history']> {
    return this.taxProfiles.history(vendorId, query);
  }

  /** The group and version of the newest declaration of each vendor id given; an id with none is absent. */
  taxProfileGroups(vendorIds: readonly string[]): ReturnType<TaxProfileService['currentGroups']> {
    return this.taxProfiles.currentGroups(vendorIds);
  }

  /** The ids of every vendor that has a declared tax profile. */
  declaredTaxProfileVendorIds(): Promise<string[]> {
    return this.taxProfiles.declaredVendorIds();
  }

  /** Latest recorded VND rate of any source (VCB or MANUAL) on or before `onOrBefore` within `lookbackDays`. */
  async rateOn(
    currency: string,
    onOrBefore: BusinessDate,
    lookbackDays = 7,
    tx?: DbTx,
  ): Promise<ExchangeRateView | null> {
    const org = await this.organizationReads.getOrganization(tx);
    if (!org) return null;
    return this.exchangeRates.rateOn(org.id, currency.toUpperCase(), onOrBefore, lookbackDays, tx);
  }

  /** Exact recorded VND rate on `rateDate` (for `RATE_TABLE` validation on invoice submit). */
  async findExactRate(currency: string, rateDate: BusinessDate, tx?: DbTx): Promise<ExchangeRateView | null> {
    const org = await this.organizationReads.getOrganization(tx);
    if (!org) return null;
    return this.exchangeRates.findExact(org.id, currency.toUpperCase(), rateDate, tx);
  }

  /** Idempotently records exchange rates for the given source (`ON CONFLICT DO NOTHING`, never overwrites existing). */
  recordRates(rows: readonly RecordExchangeRateInput[], source: ExchangeRateSource, tx?: DbTx): Promise<number> {
    return this.exchangeRates.recordRates(rows, source, tx);
  }

  /** Runs daily VCB exchange-rate sync + missing working-day backfill (invoked by worker timer). */
  syncDailyAndBackfill(getNonWorkingDates?: NonWorkingDatesReader): Promise<{ recorded: number; skipped: number }> {
    return this.exchangeRateSync.syncDailyAndBackfill(getNonWorkingDates);
  }

  /** Cancels any pending backfill sleep so worker shutdown finishes within the grace period. */
  cancelExchangeRateSync(): void {
    this.exchangeRateSync.cancel();
  }
}
