import { Inject, Injectable } from '@nestjs/common';
import { fromDateColumn } from '../../../core/business-date';
import { TransactionRunner, type DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { AuditApi } from '../../audit/public/audit.api';
import { BudgetsApi } from '../../budgets/public/budgets.api';
import { CatalogApi } from '../../catalog/public/catalog.api';
import { SubscriptionPeriodApi } from '../../catalog/public/subscription-period.api';
import { FinanceApi } from '../../finance/public/finance.api';
import { LicensingApi } from '../../licensing/public/licensing.api';
import { InvoiceDiscrepancyReferralListeners } from '../public/requests.extension-points';
import { closureRefusal, isReferred } from './invoice-discrepancy-closure.policy';
import { InvoiceDiscrepancyNotifierService } from './invoice-discrepancy-notifier.service';
import { InvoiceDiscrepancyRefusedError } from './invoice-discrepancy.errors';
import { InvoiceDiscrepancyRepo, type InvoiceDiscrepancyRow } from './invoice-discrepancy.repo';
import type { InvoiceDiscrepancyMismatch, InvoiceDiscrepancyOutcome } from './invoice-discrepancy.types';

/**
 * Finance closes the case of an invoice that differs, once, with the reason and the difference it works out (`RC-1`, `QĐ-111y`, `R-29`). The case
 * is locked first, so two closings of it queue and the second finds it closed. An explanation ends it. A suspicion that someone paid for the software
 * outside the process is told, in the same transaction, to the contexts that take it up (`SBF-08`): the case is never closed without that
 * entry, and if the entry is refused the closing is undone. Closing also resolves any `pool_variance_in_review` mark on the invoice, and when
 * closed due to exchange-rate/card-fee differences prompts the responsible IT Admin to review the subscription monthly price.
 */
@Injectable()
export class InvoiceDiscrepancyClosureService {
  @Inject(CatalogApi)
  private readonly catalog!: CatalogApi;

  @Inject(SubscriptionPeriodApi)
  private readonly periods!: SubscriptionPeriodApi;

  constructor(
    private readonly runner: TransactionRunner,
    private readonly cases: InvoiceDiscrepancyRepo,
    private readonly finance: FinanceApi,
    private readonly audit: AuditApi,
    private readonly referrals: InvoiceDiscrepancyReferralListeners,
    private readonly budgets: BudgetsApi,
    private readonly notifier: InvoiceDiscrepancyNotifierService,
    private readonly licensing: LicensingApi,
  ) {}

  /** Throws InvoiceDiscrepancyRefusedError (NOT_FOUND, ALREADY_CLOSED, DIFFERENCE_INVALID), evidence errors, and the money errors of `core/money`. */
  async close(
    actor: AuthenticatedPrincipal,
    id: string,
    input: {
      outcome: InvoiceDiscrepancyOutcome;
      reason: string;
      differenceAmount: string;
      evidenceDocumentIds?: readonly string[];
    },
  ): Promise<InvoiceDiscrepancyRow> {
    const difference = (
      await this.finance.parseMoney({ amount: input.differenceAmount, currency: 'VND' }, 'differenceAmount')
    ).amountMinor;
    if (closureRefusal({ outcome: input.outcome, differenceMinor: difference }) !== null) {
      throw new InvoiceDiscrepancyRefusedError('DIFFERENCE_INVALID');
    }

    return this.runner.run(async (tx) => {
      const row = await this.cases.lock(tx, id);
      if (!row) throw new InvoiceDiscrepancyRefusedError('NOT_FOUND');
      if (row.state !== 'OPEN') throw new InvoiceDiscrepancyRefusedError('ALREADY_CLOSED');
      const now = new Date();
      const closing = {
        by: actor.employeeId,
        at: now,
        outcome: input.outcome,
        reason: input.reason,
        differenceMinor: difference,
      };
      if (!(await this.cases.markClosed(tx, id, closing))) throw new InvoiceDiscrepancyRefusedError('ALREADY_CLOSED');
      if ((input.evidenceDocumentIds?.length ?? 0) > 0) {
        await this.catalog.attachRequiredEvidence(tx, actor, {
          owner: { kind: 'INVOICE_DISCREPANCY', id },
          purpose: 'INVOICE_DISCREPANCY_EVIDENCE',
          documentIds: input.evidenceDocumentIds,
          now,
        });
      }
      await this.budgets.markPoolVarianceResolved(tx, row.purchaseInvoiceId, now);
      await this.audit.record(tx, {
        organizationId: row.organizationId,
        actorKind: 'USER',
        actorAppUserId: actor.appUserId,
        actorRoles: actor.roles,
        action: 'INVOICE_DISCREPANCY.CLOSED',
        resourceType: 'INVOICE_DISCREPANCY',
        resourceId: id,
        before: { state: 'OPEN' },
        after: { state: 'CLOSED', outcome: input.outcome, differenceMinor: difference.toString() },
        correlationId: actor.sessionId,
      });
      if (isReferred(input.outcome)) await this.referrals.emit(tx, referralOf(row, closing));
      await this.recordDeferredRealisedSaving(tx, row, now);
      await this.notifyPriceReviewIfNeeded(tx, actor, row, input.outcome);

      return (await this.cases.find(id, tx)) as InvoiceDiscrepancyRow;
    });
  }

  private async notifyPriceReviewIfNeeded(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    row: InvoiceDiscrepancyRow,
    outcome: InvoiceDiscrepancyOutcome,
  ): Promise<void> {
    if (outcome !== 'EXCHANGE_RATE_LINE_PRICE_UPDATED') return;
    const subscriptionId =
      row.purchaseInvoice.subscriptionId ??
      (await this.budgets.purchaseInvoiceInfo(row.purchaseInvoiceId, tx))?.subscriptionId ??
      null;
    if (subscriptionId === null) return;
    await this.notifier.notifyPriceReview(tx, {
      organizationId: row.organizationId,
      subscriptionId,
      purchaseInvoiceId: row.purchaseInvoiceId,
      actorEmployeeId: actor.employeeId,
    });
  }

  private async recordDeferredRealisedSaving(tx: DbTx, row: InvoiceDiscrepancyRow, now: Date): Promise<void> {
    const invoice = row.purchaseInvoice;
    if (invoice.linkKind !== 'SUBSCRIPTION' || invoice.subscriptionId === null) return;
    const meta = await this.cases.findInvoiceMeta(tx, row.purchaseInvoiceId);
    if (!meta?.invoiceId || (meta.label !== 'RENEWAL' && meta.label !== 'PERIOD')) return;
    const serviceMonth = fromDateColumn(invoice.serviceMonth);
    // Lock the period so two concurrent case closures cannot both observe each other's case as OPEN.
    await this.periods.lockPeriod(tx, invoice.subscriptionId);
    if (
      await this.cases.hasOtherOpenCase(tx, {
        subscriptionId: invoice.subscriptionId,
        serviceMonth,
        exceptPurchaseInvoiceId: row.purchaseInvoiceId,
      })
    ) {
      return;
    }
    await this.licensing.recordRealisedSaving(tx, {
      newPeriodId: invoice.subscriptionId,
      invoiceId: meta.invoiceId,
      serviceMonth,
      now,
    });
  }
}

/** The case as the contexts that take it up read it: both sides of what differs and the money Finance could not account for. */
function referralOf(
  row: InvoiceDiscrepancyRow,
  closing: { by: string; at: Date; reason: string; differenceMinor: bigint },
) {
  const invoice = row.purchaseInvoice;
  const expectedPrice =
    invoice.expectedUnitPriceOriginalMinor !== null && invoice.expectedUnitPriceOriginalCurrency !== null
      ? { amountMinor: invoice.expectedUnitPriceOriginalMinor, currency: invoice.expectedUnitPriceOriginalCurrency }
      : null;

  return {
    organizationId: row.organizationId,
    caseId: row.id,
    purchaseInvoiceId: invoice.id,
    vendorId: invoice.vendorId,
    requestId: invoice.requestId,
    subscriptionId: invoice.subscriptionId,
    mismatches: row.mismatches as InvoiceDiscrepancyMismatch[],
    quantity: { invoice: invoice.quantity, expected: invoice.expectedQuantity },
    unitPrice: {
      invoice:
        invoice.unitPriceOriginalMinor !== null
          ? { amountMinor: invoice.unitPriceOriginalMinor, currency: invoice.unitPriceOriginalCurrency }
          : null,
      expected: expectedPrice,
    },
    differenceMinor: closing.differenceMinor,
    reason: closing.reason,
    closedByEmployeeId: closing.by,
    closedAt: closing.at,
  };
}
