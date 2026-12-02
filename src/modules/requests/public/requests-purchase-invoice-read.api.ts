import { Injectable } from '@nestjs/common';
import { fromDateColumn } from '../../../core/business-date';
import { formatAmount } from '../../../core/money/money';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { BudgetsApi } from '../../budgets/public/budgets.api';
import { LicenseLotApi } from '../../catalog/public/license-lot.api';
import { SubscriptionPeriodApi } from '../../catalog/public/subscription-period.api';
import { FinanceApi } from '../../finance/public/finance.api';
import { OperatingParametersApi } from '../../operating-parameters/public/operating-parameters.api';
import { evaluatePoolInvoiceExpectation } from '../purchase-invoice/pool-expectation/purchase-invoice-pool-expectation.policy';
import { PurchaseInvoiceRefusedError } from '../purchase-invoice/purchase-invoice.errors';
import { dongView } from '../purchase-invoice/purchase-invoice.mapper';
import { mismatchesOfRow } from '../purchase-invoice/purchase-invoice-match.policy';
import { PurchaseInvoicePlanService } from '../purchase-invoice/purchase-invoice-plan.service';
import { PurchaseInvoiceRepo, type PurchaseInvoiceRow } from '../purchase-invoice/purchase-invoice.repo';
import { confirmedSnapshotOf } from '../purchase-invoice/confirmation/purchase-invoice-confirmation.policy';
import type { PurchaseInvoiceReconciliationSnapshot } from './requests-invoice-reconciliation.types';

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
    private readonly subscriptions: SubscriptionPeriodApi,
    private readonly lots: LicenseLotApi,
  ) {}

  async targetExists(
    organizationId: string,
    target:
      | { kind: 'REQUEST'; requestId: string }
      | { kind: 'SUBSCRIPTION'; subscriptionId: string }
      | { kind: 'LICENSE_LOT'; licenseLotId: string },
    tx?: DbTx,
  ): Promise<boolean> {
    if (target.kind === 'REQUEST') {
      const request = await this.invoices.requestFacts(target.requestId, tx);
      return request !== null && request.organizationId === organizationId;
    }
    if (target.kind === 'SUBSCRIPTION') {
      const [subscription] = await this.subscriptions.getPurchaseFacts([target.subscriptionId], tx);
      if (subscription === undefined) return false;
      const lines = await this.subscriptions.linesOfSubscription(target.subscriptionId, tx);
      return lines.length === 0 || lines.some((line) => line.organizationId === organizationId);
    }
    const lot = await this.lots.findLot(target.licenseLotId, tx);
    return lot !== null && lot.organizationId === organizationId;
  }

  async reconciliationSource(
    id: string,
    tx?: DbTx,
  ): Promise<PurchaseInvoiceReconciliationSource | { snapshot: PurchaseInvoiceReconciliationSnapshot } | null> {
    const invoice = await this.invoices.find(id, tx);
    if (!invoice) return null;
    const snapshot = confirmedSnapshotOf(invoice);
    if (snapshot) return { snapshot };

    const serviceDate = fromDateColumn(invoice.serviceMonth);
    const documents = await this.invoices.documentsOf([id], tx);
    const unitPriceOriginal = await this.originalPrice(
      invoice.unitPriceOriginalMinor,
      invoice.unitPriceOriginalCurrency,
      tx,
    );
    const expectedUnitPriceOriginal =
      invoice.expectedUnitPriceOriginalMinor !== null && invoice.expectedUnitPriceOriginalCurrency !== null
        ? await this.originalPrice(
            invoice.expectedUnitPriceOriginalMinor,
            invoice.expectedUnitPriceOriginalCurrency,
            tx,
          )
        : null;
    const committed =
      invoice.linkKind === 'REQUEST' && invoice.requestId !== null
        ? await this.commitmentOf(invoice.requestId, Number(serviceDate.slice(0, 4)), tx)
        : null;
    const netMismatch = await this.netMismatchOf(invoice, tx);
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

  private async originalPrice(amountMinor: bigint, currency: string, tx?: DbTx): Promise<Amount> {
    const definition = await this.finance.findCurrency(currency, tx);
    if (definition?.minorUnit == null) throw new Error(`Missing minor unit for invoice currency ${currency}.`);
    return { amount: formatAmount(amountMinor, definition.minorUnit), currency };
  }

  private async commitmentOf(requestId: string, year: number, tx?: DbTx): Promise<Amount | null> {
    const commitments = await this.budgets.committedByRequests([requestId], tx);
    const commitment = commitments.find((item) => item.year === year);
    return commitment ? dongView(commitment.amountMinor) : null;
  }

  private async netMismatchOf(invoice: PurchaseInvoiceRow, tx?: DbTx): Promise<boolean> {
    try {
      const facts = await this.plans.poolExpectationFactsOf(invoice, tx);
      if (!facts.isK2) return false;

      const threshold = await this.operatingParameters.getValue('K2_INVOICE_VARIANCE_THRESHOLD_PERCENT', tx);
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
