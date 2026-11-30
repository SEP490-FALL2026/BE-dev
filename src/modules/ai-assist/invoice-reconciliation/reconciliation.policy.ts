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
  file: null;
  mismatch: boolean;
  fileMismatch: boolean;
}

export function reconciliationOf(source: PurchaseInvoiceReconciliationSource, fileReading: null): ReconciliationRow[] {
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

  return RECONCILIATION_FIELDS.map((field) => ({
    field,
    entered: source[field],
    approved: approved[field],
    file: fileReading,
    mismatch: mismatches[field] ?? false,
    fileMismatch: false,
  }));
}
