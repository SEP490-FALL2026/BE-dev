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

export type InvoiceReadingTarget =
  | { kind: 'REQUEST'; requestId?: string }
  | { kind: 'SUBSCRIPTION'; subscriptionId?: string }
  | { kind: 'LICENSE_LOT'; licenseLotId?: string };

export function targetOf(row: Pick<InvoiceReadingRecord, 'kind' | 'fields'>): InvoiceReadingTarget {
  if (row.kind === 'SUBSCRIPTION') {
    const subscriptionId = row.fields?.subscriptionId;
    return typeof subscriptionId === 'string' ? { kind: 'SUBSCRIPTION', subscriptionId } : { kind: 'SUBSCRIPTION' };
  }
  if (row.kind === 'LICENSE_LOT') {
    const licenseLotId = row.fields?.licenseLotId;
    return typeof licenseLotId === 'string' ? { kind: 'LICENSE_LOT', licenseLotId } : { kind: 'LICENSE_LOT' };
  }
  const requestId = row.fields?.requestId;
  return typeof requestId === 'string' ? { kind: 'REQUEST', requestId } : { kind: 'REQUEST' };
}

export function targetFieldsOf(target: InvoiceReadingTarget): Record<string, string> {
  if (target.kind === 'SUBSCRIPTION' && target.subscriptionId !== undefined) {
    return { subscriptionId: target.subscriptionId };
  }
  if (target.kind === 'REQUEST' && target.requestId !== undefined) {
    return { requestId: target.requestId };
  }
  if (target.kind === 'LICENSE_LOT' && target.licenseLotId !== undefined) {
    return { licenseLotId: target.licenseLotId };
  }
  return {};
}

export function sameTarget(a: InvoiceReadingTarget, b: InvoiceReadingTarget): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === 'SUBSCRIPTION' && b.kind === 'SUBSCRIPTION') return a.subscriptionId === b.subscriptionId;
  if (a.kind === 'REQUEST' && b.kind === 'REQUEST') return a.requestId === b.requestId;
  if (a.kind === 'LICENSE_LOT' && b.kind === 'LICENSE_LOT') return a.licenseLotId === b.licenseLotId;
  return false;
}

export function subscriptionOf(row: Pick<InvoiceReadingRecord, 'kind' | 'fields'>): string | undefined {
  const target = targetOf(row);
  return target.kind === 'SUBSCRIPTION' ? target.subscriptionId : undefined;
}

export function textSourceOf(row: Pick<InvoiceReadingRecord, 'fields'>): InvoiceTextSource | undefined {
  return invoiceTextSourceSchema.safeParse(row.fields?.textSource).data;
}

export function signConflictOf(row: Pick<InvoiceReadingRecord, 'fields'>): boolean {
  return row.fields?.signConflict === true;
}

export function creditPaperOf(row: Pick<InvoiceReadingRecord, 'fields'>): boolean {
  return row.fields?.creditPaper === true;
}

export function repairsOf(
  row: Pick<InvoiceReadingRecord, 'fields'>,
): Array<{ path: string; text: string | null }> | undefined {
  const raw = row.fields?.repairs;
  if (!Array.isArray(raw) || raw.length === 0) return undefined;
  const valid = raw.filter(
    (entry): entry is { path: string; text: string | null } =>
      typeof entry === 'object' &&
      entry !== null &&
      typeof (entry as { path?: unknown }).path === 'string' &&
      ((entry as { text?: unknown }).text === null || typeof (entry as { text?: unknown }).text === 'string'),
  );
  return valid.length > 0 ? valid : undefined;
}

export function fieldsOf(row: Pick<InvoiceReadingRecord, 'fields'>): ReturnType<typeof emptyInvoice> | null {
  if (!row.fields) return null;
  const fields = { ...row.fields };
  delete fields.subscriptionId;
  delete fields.requestId;
  delete fields.licenseLotId;
  delete fields.textSource;
  delete fields.signConflict;
  delete fields.creditPaper;
  delete fields.repairs;
  const checked = invoiceFieldsSchema.safeParse(fields);
  return checked.success ? checked.data : null;
}

/** True when a completed reading produced no usable data and should be retired on re-read (S8). */
export function isEmptyReading(row: Pick<InvoiceReadingRecord, 'status' | 'errorCode' | 'fields'>): boolean {
  if (row.status !== 'COMPLETED') return false;
  if (row.errorCode === 'AI.OUTPUT_INVALID') return true;
  const parsed = fieldsOf(row);
  if (!parsed) return true;
  const hasFieldValue = Object.values(parsed.fields).some((field) => field !== undefined && field.value !== null);
  return !hasFieldValue && parsed.lines.length === 0 && (parsed.taxLines?.length ?? 0) === 0;
}
