import { Injectable } from '@nestjs/common';
import { Page } from '../../../core/application/pagination';
import { formatAmount } from '../../../core/money/money';
import { withFlatMoneyField, withMoneyPath } from '../../../core/money/money-path';
import { CurrencyNotSupportedError } from '../../../core/money/money.errors';
import { formatRatePercent } from '../../../core/money/tax-estimate';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { FinanceApi } from '../../finance/public/finance.api';
import type {
  TaxEstimateBasis,
  TaxGroup,
  TaxLineInput,
  TaxPayer,
  TaxProfileView,
} from '../../finance/public/finance.types';
import { VendorQueryService } from './vendor-query.service';

export interface TaxEstimateView {
  basis: TaxEstimateBasis;
  label: 'ESTIMATE' | 'NO_PROFILE';
  /** Null, and `lines` empty, when the vendor has no tax profile (Owner 02/12/2026). */
  group: TaxGroup | null;
  currency: string;
  netAmount: string;
  /** '0' when `basis` is `NO_PROFILE` (Owner 03/12/2026); so are the two amounts below. */
  taxAmount: string;
  deductibleTaxAmount: string;
  nonDeductibleTaxAmount: string;
  /** Equal to `netAmount` when `basis` is `NO_PROFILE`. */
  estimatedCost: string;
  lines: Array<{ taxType: string; ratePercent: string; deductible: boolean; payer: TaxPayer; taxAmount: string }>;
}

/**
 * The tax profile of a vendor as the catalog routes serve it: the vendor is checked here (it is a catalog table), the
 * profile and the estimate come from finance. The estimate is a read: nothing is stored and nothing is a tax payable.
 */
@Injectable()
export class VendorTaxService {
  constructor(
    private readonly vendors: VendorQueryService,
    private readonly finance: FinanceApi,
  ) {}

  /** Throws VendorNotFoundError. */
  async get(vendorId: string): Promise<{
    vendorId: string;
    status: 'DECLARED' | 'MISSING';
    profile: TaxProfileView | null;
  }> {
    await this.vendors.require(vendorId);

    return { vendorId, ...(await this.finance.taxProfileOf(vendorId)) };
  }

  /** Throws VendorNotFoundError and the line errors of finance. A profile equal to the current one is `changed: false`. */
  async declare(
    actor: AuthenticatedPrincipal,
    vendorId: string,
    input: { group?: TaxGroup; lines: TaxLineInput[] },
  ): Promise<{ profile: TaxProfileView; changed: boolean }> {
    await this.vendors.require(vendorId);

    return this.finance.declareTaxProfile(actor, vendorId, input);
  }

  async history(vendorId: string, query: { page: number; pageSize: number }): Promise<Page<TaxProfileView>> {
    await this.vendors.require(vendorId);

    return this.finance.taxProfileHistory(vendorId, query);
  }

  /**
   * Throws VendorNotFoundError, CurrencyNotSupportedError and the money errors of `core/money` (a negative price is out
   * of range). The answer says whether it came from the vendor's profile or the vendor has none (`NO_PROFILE`: no tax
   * is guessed, every tax amount is 0 and the cost equals the net price, Owner 02/12/2026 and 03/12/2026).
   */
  async estimate(vendorId: string, input: { netAmount: string; currency: string }): Promise<TaxEstimateView> {
    await this.vendors.require(vendorId);
    // `netAmount` is a flat field of the query, not a money object: a malformed text points at `netAmount`, not `netAmount.amount`.
    const money = await withFlatMoneyField(() =>
      this.finance.parseMoney({ amount: input.netAmount, currency: input.currency }, 'netAmount'),
    );
    const currency = await this.finance.findCurrency(money.currency);
    if (!currency) throw new CurrencyNotSupportedError(money.currency);

    // A negative price is refused by the estimate itself: it is the same field of the query.
    const estimate = await withMoneyPath('netAmount', () => this.finance.estimateTax(vendorId, money.amountMinor));
    const show = (minor: bigint): string => formatAmount(minor, currency.minorUnit);

    // No profile: no group and no lines, so no payer is read; every tax amount is 0 and the cost equals the net price.
    const payer: TaxPayer = estimate.group === 'T2' ? 'BUYER_REMITS' : 'VENDOR_COLLECTS';

    return {
      basis: estimate.basis,
      label: estimate.basis === 'PROFILE' ? 'ESTIMATE' : 'NO_PROFILE',
      group: estimate.group,
      currency: currency.code,
      netAmount: show(money.amountMinor),
      taxAmount: show(estimate.taxMinor),
      deductibleTaxAmount: show(estimate.deductibleMinor),
      nonDeductibleTaxAmount: show(estimate.nonDeductibleMinor),
      estimatedCost: show(estimate.estimatedCostMinor),
      lines: estimate.lines.map((line) => ({
        taxType: line.taxType,
        ratePercent: formatRatePercent(line.rateBp),
        deductible: line.deductible,
        payer,
        taxAmount: show(line.taxMinor),
      })),
    };
  }
}
