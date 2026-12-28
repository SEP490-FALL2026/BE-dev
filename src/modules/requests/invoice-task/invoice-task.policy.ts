import type { BusinessDate } from '../../../core/business-date';
import { nthWorkingDayFrom, type NonWorkingDates } from '../../../core/working-days';
import type { InvoicePeriodKey, InvoicePeriodState } from './invoice-period-source.types';
import type { InvoiceTaskRow } from './invoice-task.types';

/** The working days the IT Admin has after the payment day to submit the invoice of the period (QĐ-129e, C-2, F-7). */
export const INVOICE_DUE_WORKING_DAYS = 5;

export type InvoiceTaskTransition = 'KEEP' | 'CLOSE_INVOICED' | 'CLOSE_ENDED' | 'REOPEN';

/** Pure transition table for an invoice task given the current state of its billing period. */
export function nextState(
  task: Pick<InvoiceTaskRow, 'state' | 'closedReason'> & { subjectKind?: InvoiceTaskRow['subjectKind'] },
  periodState: InvoicePeriodState,
): InvoiceTaskTransition {
  if (task.state === 'OPEN') {
    if (periodState === 'COVERED') return 'CLOSE_INVOICED';
    if (periodState === 'NOT_OWED') return 'CLOSE_ENDED';
    return 'KEEP';
  }
  if (
    periodState === 'UNPAID' &&
    (task.closedReason === 'INVOICED' || (task.subjectKind === 'LICENSE_LOT' && task.closedReason === 'ENDED'))
  ) {
    return 'REOPEN';
  }
  return 'KEEP';
}

export function isOverdue(dueOn: BusinessDate, today: BusinessDate): boolean {
  return today > dueOn;
}

/** The last day an invoice is on time: the fifth working day, the payment day being day 1 when it is a working day (QĐ-104k(2), QĐ-129e). */
export function invoiceDueDate(paymentDate: BusinessDate, nonWorkingDates: NonWorkingDates): BusinessDate {
  return nthWorkingDayFrom(paymentDate, INVOICE_DUE_WORKING_DAYS, nonWorkingDates);
}

/** Canonical map key for a billing period across invoice-task (L0) and purchase-invoice (L3) (N-2). */
export function invoicePeriodKeyOf(key: InvoicePeriodKey): string {
  return `${key.kind}:${key.subjectId}:${key.paymentDate}`;
}
