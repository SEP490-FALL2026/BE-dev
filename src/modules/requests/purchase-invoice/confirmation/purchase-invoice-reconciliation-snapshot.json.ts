import { nullableJsonColumn } from '../../../../infrastructure/database/json-column';
import { purchaseInvoiceReconciliationSnapshotSchema } from '../../public/requests-invoice-reconciliation.types';

export const reconciliationSnapshotJson = nullableJsonColumn({
  table: 'purchase_invoices',
  column: 'reconciliation_snapshot',
  schema: purchaseInvoiceReconciliationSnapshotSchema,
  encode: (snapshot) => snapshot,
});
