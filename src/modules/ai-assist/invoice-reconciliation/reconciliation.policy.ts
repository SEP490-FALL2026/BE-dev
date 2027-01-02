import { Prisma } from '../../../generated/prisma/client';
import type { PurchaseInvoiceReconciliationSource } from '../../requests/public/requests-purchase-invoice-read.api';
import { RECONCILIATION_FIELDS, type FileWarning } from '../../requests/public/requests-invoice-reconciliation.types';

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
  Record<
    | 'quantity'
    | 'unitPriceOriginal'
    | 'currency'
    | 'netAmount'
    | 'subtotal'
    | 'total'
    | 'issuedOn'
    | 'servicePeriodMonth',
    FieldReading
  >
>;

function isNegativeAmount(reading: FieldReading | undefined): boolean {
  if (!reading?.value) return false;
  try {
    return new Prisma.Decimal(reading.value).lt(0);
  } catch {
    return false;
  }
}

export function fileWarningsOf(
  fields: FileFields | null,
  marks: { creditPaper: boolean; signConflict: boolean },
): FileWarning[] {
  const warnings: FileWarning[] = [];
  if (
    marks.creditPaper ||
    isNegativeAmount(fields?.netAmount) ||
    isNegativeAmount(fields?.subtotal) ||
    isNegativeAmount(fields?.total)
  ) {
    warnings.push('CREDIT_NOTE');
  }
  if (marks.signConflict) warnings.push('SIGN_UNCERTAIN');
  return warnings;
}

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
  if (entered === null || file === null) return false;
  if (typeof entered === 'object' && typeof file === 'object') {
    return entered.currency !== file.currency || !new Prisma.Decimal(entered.amount).equals(file.amount);
  }
  if (field === 'quantity') return !new Prisma.Decimal(entered as number).equals(file as string | number);
  return entered !== file;
}
export function reconciliationOf(
  source: PurchaseInvoiceReconciliationSource,
  fileReading: FileFields | null,
  warnings: readonly FileWarning[],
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
      fileMismatch: (field === 'net' && warnings.length > 0) || differs(field, source[field], file),
    };
  });
}
