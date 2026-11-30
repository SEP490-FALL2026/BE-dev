import { Injectable } from '@nestjs/common';
import { fromDateColumn } from '../../../core/business-date';
import { formatAmount } from '../../../core/money/money';
import { BudgetsApi } from '../../budgets/public/budgets.api';
import { FinanceApi } from '../../finance/public/finance.api';
import { OperatingParametersApi } from '../../operating-parameters/public/operating-parameters.api';
import { evaluatePoolInvoiceExpectation } from '../purchase-invoice/pool-expectation/purchase-invoice-pool-expectation.policy';
import { PurchaseInvoiceRefusedError } from '../purchase-invoice/purchase-invoice.errors';
import { dongView } from '../purchase-invoice/purchase-invoice.mapper';
import { mismatchesOfRow } from '../purchase-invoice/purchase-invoice-match.policy';
import { PurchaseInvoicePlanService } from '../purchase-invoice/purchase-invoice-plan.service';
import { PurchaseInvoiceRepo, type PurchaseInvoiceRow } from '../purchase-invoice/purchase-invoice.repo';

type Amount = { amount: string; currency: string };

export interface PurchaseInvoiceReconciliationSource {
  quantity: number;
  expectedQuantity: number | null;
  unitPriceOriginal: Amount;
  expectedUnitPriceOriginal: Amount | null;
  net: Amount;
  committed: Amount | null;
  deductibleTax: Amount;
  nonDeductibleTax: Amount;
  issuedOn: string;
  serviceMonth: string;
  flags: string[];
  quantityMismatch: boolean;
  unitPriceMismatch: boolean;
  netMismatch: boolean;
  documents: { documentId: string; position: number }[];
}

@Injectable()
export class RequestsPurchaseInvoiceReadApi {
  constructor(
    private readonly invoices: PurchaseInvoiceRepo,
    private readonly budgets: BudgetsApi,
    private readonly finance: FinanceApi,
    private readonly plans: PurchaseInvoicePlanService,
    private readonly operatingParameters: OperatingParametersApi,
  ) {}

  async reconciliationSource(id: string): Promise<PurchaseInvoiceReconciliationSource | null> {
    const invoice = await this.invoices.find(id);
    if (!invoice) return null;

    const serviceDate = fromDateColumn(invoice.serviceMonth);
    const [documents, unitPriceOriginal, expectedUnitPriceOriginal, committed, netMismatch] = await Promise.all([
      this.invoices.documentsOf([id]),
      this.originalPrice(invoice.unitPriceOriginalMinor, invoice.unitPriceOriginalCurrency),
      invoice.expectedUnitPriceOriginalMinor !== null && invoice.expectedUnitPriceOriginalCurrency !== null
        ? this.originalPrice(invoice.expectedUnitPriceOriginalMinor, invoice.expectedUnitPriceOriginalCurrency)
        : null,
      invoice.linkKind === 'REQUEST' && invoice.requestId !== null
        ? this.commitmentOf(invoice.requestId, Number(serviceDate.slice(0, 4)))
        : null,
      this.netMismatchOf(invoice),
    ]);
    const mismatches = invoice.matchResult === 'PRICE_QUANTITY_EXCEPTION' ? mismatchesOfRow(invoice) : [];

    return {
      quantity: invoice.quantity,
      expectedQuantity: invoice.expectedQuantity,
      unitPriceOriginal,
      expectedUnitPriceOriginal,
      net: dongView(invoice.netMinor),
      committed,
      deductibleTax: dongView(invoice.deductibleTaxMinor),
      nonDeductibleTax: dongView(invoice.nonDeductibleTaxMinor),
      issuedOn: fromDateColumn(invoice.issuedOn),
      serviceMonth: serviceDate.slice(0, 7),
      flags: invoice.flags,
      quantityMismatch: mismatches.includes('QUANTITY'),
      unitPriceMismatch: mismatches.includes('UNIT_PRICE'),
      netMismatch,
      documents: documents.get(id) ?? [],
    };
  }

  private async originalPrice(amountMinor: bigint, currency: string): Promise<Amount> {
    const definition = await this.finance.findCurrency(currency);
    if (definition?.minorUnit == null) throw new Error(`Missing minor unit for invoice currency ${currency}.`);
    return { amount: formatAmount(amountMinor, definition.minorUnit), currency };
  }

  private async commitmentOf(requestId: string, year: number): Promise<Amount | null> {
    const commitments = await this.budgets.committedByRequests([requestId]);
    const commitment = commitments.find((item) => item.year === year);
    return commitment ? dongView(commitment.amountMinor) : null;
  }

  private async netMismatchOf(invoice: PurchaseInvoiceRow): Promise<boolean> {
    try {
      const facts = await this.plans.poolExpectationFactsOf(invoice);
      if (!facts.isK2) return false;

      const threshold = await this.operatingParameters.getValue('K2_INVOICE_VARIANCE_THRESHOLD_PERCENT');
      return evaluatePoolInvoiceExpectation({
        source: facts.source,
        netMinor: invoice.netMinor,
        nonDeductibleTaxMinor: invoice.nonDeductibleTaxMinor,
        thresholdPercent: Number(threshold),
        varianceMonth: fromDateColumn(invoice.serviceMonth),
      }).exceedsThreshold;
    } catch (error) {
      if (error instanceof PurchaseInvoiceRefusedError && error.reason === 'NO_PLACE') return false;
      throw error;
    }
  }
}
