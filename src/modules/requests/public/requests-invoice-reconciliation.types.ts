import { z } from 'zod';

export const PURCHASE_INVOICE_FLAGS = [
  'OVER_APPROVED',
  'OUTSIDE_TERM',
  'NO_EXPECTED_AMOUNT',
  'SELLER_NAME_DIFFERS',
] as const;

export const RECONCILIATION_FILE_WARNINGS = ['CREDIT_NOTE', 'SIGN_UNCERTAIN'] as const;
export type FileWarning = (typeof RECONCILIATION_FILE_WARNINGS)[number];

export const RECONCILIATION_FIELDS = [
  'quantity',
  'unitPriceOriginal',
  'net',
  'deductibleTax',
  'nonDeductibleTax',
  'issuedOn',
  'serviceMonth',
] as const;

const value = z.union([z.int(), z.string(), z.strictObject({ amount: z.string(), currency: z.string() })]);
const row = z.strictObject({
  field: z.enum(RECONCILIATION_FIELDS),
  entered: value.nullable(),
  approved: value.nullable(),
  file: value.nullable(),
  mismatch: z.boolean(),
  fileMismatch: z.boolean(),
});
export const purchaseInvoiceReconciliationSnapshotSchema = z.strictObject({
  rows: z.array(row).length(RECONCILIATION_FIELDS.length),
  flags: z.array(z.enum(PURCHASE_INVOICE_FLAGS)).max(PURCHASE_INVOICE_FLAGS.length),
  fileSource: z.enum(['MODEL', 'SIMULATED']).nullable().default(null),
  fileWarnings: z.array(z.enum(RECONCILIATION_FILE_WARNINGS)).max(RECONCILIATION_FILE_WARNINGS.length).default([]),
});
export type PurchaseInvoiceReconciliationSnapshot = z.output<typeof purchaseInvoiceReconciliationSnapshotSchema>;
