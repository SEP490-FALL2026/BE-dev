import type { InvoiceReadingRecord } from '../invocation/invoice-reading.repo';
import {
  invoiceTextSourceSchema,
  type InvoiceExtractionRequestV2,
  type InvoiceTextSource,
} from '../ai-service/ai-contract-v2.types';
import type { InvocationOutcome } from '../invocation/invocation.types';
import { invoiceFieldsSchema, type emptyInvoice } from './invoice-span.policy';

export const INVOICE_READING_FEATURE = 'PURCHASE_INVOICE_READING';
export const INVOICE_READING_HOURLY_LIMIT = 20;
export const INVOICE_READING_RATE_WINDOW_MS = 60 * 60 * 1000;
const transientErrors = new Set(['AI.PROVIDER_TIMEOUT', 'AI.PROVIDER_UNAVAILABLE', 'AI.QUEUE_EXPIRED']);

export function isTransientInvoiceReadingError(code: string | null): boolean {
  return code !== null && transientErrors.has(code);
}

export type InvoiceCallResult = {
  state: 'COMPLETED' | 'NOT_READABLE' | 'FAILED';
  fields: ReturnType<typeof emptyInvoice> | null;
  textSource?: InvoiceTextSource;
  outcome: InvocationOutcome;
  deferSeconds?: number;
};
export type InvoiceCallSource = {
  document: InvoiceExtractionRequestV2['document'];
  actor: { appUserId: string; employeeId: string; roles: string[]; sessionId: string };
};

export function subscriptionOf(row: InvoiceReadingRecord): string | undefined {
  const subscriptionId = row.fields?.subscriptionId;
  return row.kind === 'SUBSCRIPTION' && typeof subscriptionId === 'string' ? subscriptionId : undefined;
}

export function textSourceOf(row: Pick<InvoiceReadingRecord, 'fields'>): InvoiceTextSource | undefined {
  return invoiceTextSourceSchema.safeParse(row.fields?.textSource).data;
}

export function fieldsOf(row: Pick<InvoiceReadingRecord, 'fields'>): ReturnType<typeof emptyInvoice> | null {
  if (!row.fields) return null;
  const fields = { ...row.fields };
  delete fields.subscriptionId;
  delete fields.textSource;
  const checked = invoiceFieldsSchema.safeParse(fields);
  return checked.success ? checked.data : null;
}
