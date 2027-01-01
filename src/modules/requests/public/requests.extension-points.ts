import { Injectable } from '@nestjs/common';
import { Hook } from '../../../core/extension/hook';
import { Contributions } from '../../../core/extension/contributions';
import { Listeners } from '../../../core/extension/listeners';
import type { BusinessDate } from '../../../core/business-date';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { PurchaseInvoiceReconciliationSnapshot } from './requests-invoice-reconciliation.types';
import type { TransferReleaseInput } from './requests.types';

export interface InvoiceSellerNameProvider {
  sellerNameOf(documents: readonly { documentId: string; position: number }[], tx?: DbTx): Promise<string | null>;
}

@Injectable()
export class InvoiceSellerNameHook extends Hook<InvoiceSellerNameProvider> {
  constructor() {
    super('requests.purchase-invoice-seller-name');
  }
}

export interface PurchaseInvoiceReconciliationSnapshotProvider {
  snapshotOf(tx: DbTx, invoiceId: string): Promise<PurchaseInvoiceReconciliationSnapshot>;
}

@Injectable()
export class PurchaseInvoiceReconciliationSnapshotHook extends Hook<PurchaseInvoiceReconciliationSnapshotProvider> {
  constructor() {
    super('requests.purchase-invoice-reconciliation-snapshot');
  }
}

/**
 * How a request ended for some of the people it is for: the seat they asked for was granted (`GRANTED`), or the request ended for
 * them without one (`ENDED_WITHOUT_GRANT`: refused, refused by the IT Admin, withdrawn, cancelled, failed or closed as failed, left out
 * of the file the head sent on, closed because the person was transferred or left). A request for one person makes one event for that
 * person; a request for a group makes one event for each person whose line reaches its own end, naming only that person, so a listener
 * learns each line when it ends and never has to read a line that is still open.
 */
export interface RequestOutcomeEvent {
  organizationId: string;
  requestId: string;
  /** The department the request was sent from (a paid request keeps it whoever is transferred later). */
  departmentId: string;
  /** The plan asked for; null for software that is not in the catalog. */
  planId: string | null;
  /** The people the outcome is for, sorted. */
  beneficiaryEmployeeIds: string[];
  outcome: 'GRANTED' | 'ENDED_WITHOUT_GRANT';
  /** The day it ended on the calendar of the organization, as YYYY-MM-DD. */
  endedOn: string;
}

/**
 * The contexts that hear how a request ended (the personnel context: revoking the old seat of a transfer review that said
 * `STILL_NEEDED`), told in the transaction in which it ended, so what follows is never left half done; a listener that throws undoes
 * the outcome as well. They are added when their module starts, so requests never imports them.
 */
@Injectable()
export class RequestOutcomeListeners extends Listeners<RequestOutcomeEvent, DbTx> {
  constructor() {
    super('requests.outcome');
  }
}

/**
 * A case of an invoice that differs that Finance closed as a suspicion that the software was paid for outside the process (`RC-1`, `QĐ-111y`, `R-29`):
 * what the invoice says and what was approved or bought, side by side, and the money Finance could not account for. The review of the accounts
 * at the vendor (`SBF-08`) takes it up as a case of its own.
 */
export interface InvoiceDiscrepancyReferral {
  organizationId: string;
  caseId: string;
  purchaseInvoiceId: string;
  vendorId: string;
  /** The request or the subscription the invoice was for: one of them. */
  requestId: string | null;
  subscriptionId: string | null;
  /** What differs: seat count, unit price, or expected pool amount; in a fixed order. */
  mismatches: Array<'QUANTITY' | 'UNIT_PRICE' | 'EXPECTED_AMOUNT'>;
  /** The count the invoice states and the count that was approved or bought; null for a side nobody knew. */
  quantity: { invoice: number; expected: number | null };
  /** The price of one the invoice states (null when omitted on a mixed-price period invoice) and the one of the plan or subscription, in minor units. */
  unitPrice: {
    invoice: { amountMinor: bigint; currency: string } | null;
    expected: { amountMinor: bigint; currency: string } | null;
  };
  /** What Finance could not account for, in dong. */
  differenceMinor: bigint;
  reason: string;
  closedByEmployeeId: string;
  closedAt: Date;
}

/**
 * The contexts that take up a case closed as a suspicion (the usage context: the accounts at the vendor against the rights on record), told in the
 * transaction in which Finance closes it, so a closed case is never left without the entry it was sent on as, and a listener that throws undoes the
 * closing. They are added when their module starts, so requests never imports them.
 */
@Injectable()
export class InvoiceDiscrepancyReferralListeners extends Listeners<InvoiceDiscrepancyReferral, DbTx> {
  constructor() {
    super('requests.invoice-discrepancy-referral');
  }
}

/** Emitted in the final transaction of the 01/01 commitment pass after marking the year completed (`SPEC-S 2.0 §5.10`). */
export interface YearStartPassCompleted {
  organizationId: string;
  year: number;
  now: Date;
}

@Injectable()
export class YearStartPassCompletedListeners extends Listeners<YearStartPassCompleted, DbTx> {
  constructor() {
    super('requests.year-start-pass-completed');
  }
}

export interface YearStartTransferSource {
  appliedFrom(tx: DbTx, organizationId: string, fromDate: BusinessDate): Promise<TransferReleaseInput[]>;
}

@Injectable()
export class YearStartTransferReader extends Contributions<YearStartTransferSource> {
  constructor() {
    super('requests.year-start-transfers');
  }

  async appliedFrom(tx: DbTx, organizationId: string, fromDate: BusinessDate): Promise<TransferReleaseInput[]> {
    const rows: TransferReleaseInput[] = [];
    for (const source of this.all()) rows.push(...(await source.appliedFrom(tx, organizationId, fromDate)));
    return rows;
  }
}
