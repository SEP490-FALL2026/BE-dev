import { Prisma } from '../../../generated/prisma/client';
import type { PurchaseInvoiceReconciliationSource } from '../../requests/public/requests-purchase-invoice-read.api';

export const RECONCILIATION_FIELDS = [
  'quantity',
  'unitPriceOriginal',
  'net',
  'deductibleTax',
  'nonDeductibleTax',
  'issuedOn',
  'serviceMonth',
] as const;

type ReconciliationField = (typeof RECONCILIATION_FIELDS)[number];
type ReconciliationValue = PurchaseInvoiceReconciliationSource[ReconciliationField];

export interface ReconciliationRow {
  field: ReconciliationField;
  entered: ReconciliationValue;
  approved: ReconciliationValue | null;
  file: ReconciliationValue | null;
  mismatch: boolean;
  fileMismatch: boolean;
}

type FieldReading = { status: string; value: string | null };
type FileFields = Partial<
  Record<'quantity' | 'unitPriceOriginal' | 'currency' | 'netAmount' | 'issuedOn' | 'servicePeriodMonth', FieldReading>
>;

function verified(reading: FieldReading | undefined): string | null {
  return reading?.status === 'VERIFIED' ? reading.value : null;
}

function amountOf(amount: string | null, currency: string | null): ReconciliationValue | null {
  return amount !== null && currency !== null ? { amount, currency } : null;
}

function fileColumns(fields: FileFields | null): Partial<Record<ReconciliationField, ReconciliationValue | null>> {
  if (!fields) return {};
  const rawQuantity = verified(fields.quantity);
  const quantity = rawQuantity === null ? null : Number(rawQuantity);
  return {
    quantity: quantity === null || Number.isSafeInteger(quantity) ? quantity : rawQuantity,
    unitPriceOriginal: amountOf(verified(fields.unitPriceOriginal), verified(fields.currency)),
    net: amountOf(verified(fields.netAmount), 'VND'),
    issuedOn: verified(fields.issuedOn),
    serviceMonth: verified(fields.servicePeriodMonth),
  };
}

function differs(field: ReconciliationField, entered: ReconciliationValue, file: ReconciliationValue | null) {
  if (file === null) return false;
  if (typeof entered === 'object' && typeof file === 'object') {
    return entered.currency !== file.currency || !new Prisma.Decimal(entered.amount).equals(file.amount);
  }
  if (field === 'quantity') return !new Prisma.Decimal(entered as number).equals(file as string | number);
  return entered !== file;
}
export function reconciliationOf(
  source: PurchaseInvoiceReconciliationSource,
  fileReading: FileFields | null,
): ReconciliationRow[] {
  const approved = {
    quantity: source.expectedQuantity,
    unitPriceOriginal: source.expectedUnitPriceOriginal,
    net: source.committed,
    deductibleTax: null,
    nonDeductibleTax: null,
    issuedOn: null,
    serviceMonth: null,
  };
  const mismatches: Partial<Record<ReconciliationField, boolean>> = {
    quantity: source.quantityMismatch,
    unitPriceOriginal: source.unitPriceMismatch,
    net: source.netMismatch,
  };

  const files = fileColumns(fileReading);
  return RECONCILIATION_FIELDS.map((field) => {
    const file = files[field] ?? null;
    return {
      field,
      entered: source[field],
      approved: approved[field],
      file,
      mismatch: mismatches[field] ?? false,
      fileMismatch: differs(field, source[field], file),
    };
  });
}
