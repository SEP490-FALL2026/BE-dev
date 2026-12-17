import { Prisma } from '../../../../generated/prisma/client';
import type { PurchaseInvoiceRefusal } from '../purchase-invoice.errors';

function constraintOf(error: Prisma.PrismaClientKnownRequestError): string | undefined {
  const cause = (
    error.meta?.driverAdapterError as { cause?: { originalMessage?: unknown; message?: unknown } } | undefined
  )?.cause;
  const constraintName = /(?:unique constraint|\[constraint) "([^"]+)"/;
  return [cause?.originalMessage, cause?.message]
    .map((message) => (typeof message === 'string' ? constraintName.exec(message)?.[1] : undefined))
    .find((value) => value !== undefined);
}

const BY_CONSTRAINT = new Map<string, PurchaseInvoiceRefusal>([
  ['purchase_invoices_seat_purchase_open_key', 'SEAT_PURCHASE_INVOICED'],
  ['purchase_invoices_license_lot_open_key', 'LOT_ALREADY_INVOICED'],
  ['purchase_invoices_resubmission_key', 'ALREADY_RESUBMITTED'],
]);

/** Gives the violated constraint precedence over any column hints from the adapter. */
export function uniqueRefusalOf(error: unknown): PurchaseInvoiceRefusal | null {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') return null;
  const name = constraintOf(error);
  if (name !== undefined) return BY_CONSTRAINT.get(name) ?? 'NUMBER_TAKEN';

  const target = error.meta?.target;
  if (Array.isArray(target)) {
    if (target.includes('seat_purchase_id')) return 'SEAT_PURCHASE_INVOICED';
    if (target.includes('license_lot_id')) return 'LOT_ALREADY_INVOICED';
    if (target.includes('resubmission_of_id')) return 'ALREADY_RESUBMITTED';
  }
  return 'NUMBER_TAKEN';
}
