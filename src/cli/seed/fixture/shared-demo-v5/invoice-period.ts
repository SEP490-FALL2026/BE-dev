/** Days to move `created_at` back for the 3 invoice-period demo subscriptions (SPEC S7.3). */
export const INVOICE_PERIOD_BACKDATE_DAYS = 80;

export type InvoicePeriodTarget = 'SUBMITTED' | 'RETURNED';

export interface InvoicePeriodSeedSpec {
  readonly subscriptionKey: string;
  readonly appCode: string;
  /** Target state for P3 (oldest unpaid period outside D0 month). */
  readonly p3Target: InvoicePeriodTarget;
  /** Target state for P2 (second oldest unpaid period outside D0 month); omitted = left unpaid for API sweep. */
  readonly p2Target?: InvoicePeriodTarget;
}

/**
 * SPEC S7.3: backdate Canva, Adobe, Jira by 80 days; open and invoice Canva P3 (SUBMITTED), Jira P3 (SUBMITTED),
 * Adobe P3 (RETURNED), Canva P2 (RETURNED). Adobe P2 and Jira P2 remain unpaid for the API sweep.
 */
export const INVOICE_PERIOD_SEEDS: readonly InvoicePeriodSeedSpec[] = [
  { subscriptionKey: 'canva', appCode: 'CANVA', p3Target: 'SUBMITTED', p2Target: 'RETURNED' },
  { subscriptionKey: 'adobe', appCode: 'ADOBE', p3Target: 'RETURNED' },
  { subscriptionKey: 'jira', appCode: 'JIRA', p3Target: 'SUBMITTED' },
];

export function invoicePeriodNumber(appCode: string, servicePeriodMonth: string): string {
  return `W9-INV-${appCode}-${servicePeriodMonth.replace('-', '')}`;
}
