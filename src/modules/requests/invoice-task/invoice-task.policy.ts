import type { BusinessDate } from '../../../core/business-date';
import { nthWorkingDayFrom, type NonWorkingDates } from '../../../core/working-days';
import type { InvoicePeriodState } from './invoice-period-source.types';
import type { InvoiceTaskRow } from './invoice-task.types';

export const INVOICE_TASK_DUE_WORKING_DAYS = 5;

export type InvoiceTaskTransition = 'KEEP' | 'CLOSE_INVOICED' | 'CLOSE_ENDED' | 'REOPEN';

/** Pure transition table for an invoice task given the current state of its billing period. */
export function nextState(
  task: Pick<InvoiceTaskRow, 'state' | 'closedReason'>,
  periodState: InvoicePeriodState,
): InvoiceTaskTransition {
  if (task.state === 'OPEN') {
    if (periodState === 'COVERED') return 'CLOSE_INVOICED';
    if (periodState === 'NOT_OWED') return 'CLOSE_ENDED';
    return 'KEEP';
  }
  if (task.closedReason === 'INVOICED' && periodState === 'UNPAID') return 'REOPEN';
  return 'KEEP';
}

export function isOverdue(dueOn: BusinessDate, today: BusinessDate): boolean {
  return today > dueOn;
}

export function invoiceTaskDueDate(paymentDate: BusinessDate, nonWorkingDates: NonWorkingDates): BusinessDate {
  return nthWorkingDayFrom(paymentDate, INVOICE_TASK_DUE_WORKING_DAYS, nonWorkingDates);
}
