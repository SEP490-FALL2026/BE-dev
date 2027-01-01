import type { BusinessDate } from '../../../core/business-date';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';

export type InvoicePeriodKind = 'SUBSCRIPTION' | 'REQUEST' | 'LICENSE_LOT';

export interface InvoicePeriodKey {
  kind: InvoicePeriodKind;
  subjectId: string;
  paymentDate: BusinessDate;
}

export type InvoicePeriodState = 'COVERED' | 'UNPAID' | 'NOT_OWED';

export interface UnpaidInvoicePeriod extends InvoicePeriodKey {
  kind: 'SUBSCRIPTION' | 'REQUEST';
  planId: string;
  departmentId: string | null;
  serviceMonth: BusinessDate;
  months: number;
  dueDate: BusinessDate;
}

export interface UnpaidLot {
  lotId: string;
  planId: string;
  purchasedOn: BusinessDate;
  dueOn: BusinessDate;
}

export interface InvoicePeriodSource {
  unpaidPeriods(tx?: DbTx): Promise<UnpaidInvoicePeriod[]>;
  /** Key format: `${kind}:${subjectId}:${paymentDate}`. */
  periodStates(keys: readonly InvoicePeriodKey[], tx?: DbTx): Promise<Map<string, InvoicePeriodState>>;
  unpaidLots(today: BusinessDate, tx?: DbTx): Promise<UnpaidLot[]>;
}

export const INVOICE_PERIOD_SOURCE = Symbol('INVOICE_PERIOD_SOURCE');
