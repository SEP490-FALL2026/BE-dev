import type { InvoiceReadingRecord } from '../invocation/invoice-reading.repo';
import type { InvoiceExtractionRequestV2 } from '../ai-service/ai-contract-v2.types';
import type { InvocationOutcome } from '../invocation/invocation.types';
import type { emptyInvoice } from './invoice-span.policy';

export const INVOICE_READING_FEATURE = 'PURCHASE_INVOICE_READING';
export type InvoiceCallResult = {
  state: 'COMPLETED' | 'NOT_READABLE' | 'FAILED';
  fields: ReturnType<typeof emptyInvoice> | null;
  outcome: InvocationOutcome;
};
export type InvoiceCallSource = {
  document: InvoiceExtractionRequestV2['document'];
  actor: { appUserId: string; employeeId: string; roles: string[]; sessionId: string };
};

export function subscriptionOf(row: InvoiceReadingRecord): string | undefined {
  const subscriptionId = row.fields?.subscriptionId;
  return row.kind === 'SUBSCRIPTION' && typeof subscriptionId === 'string' ? subscriptionId : undefined;
}
