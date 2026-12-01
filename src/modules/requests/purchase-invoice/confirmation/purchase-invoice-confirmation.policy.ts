import type { PurchaseInvoiceReconciliationSnapshot } from '../../public/requests-invoice-reconciliation.types';
import { reconciliationSnapshotJson } from './purchase-invoice-reconciliation-snapshot.json';

export function confirmationSnapshotColumns(snapshot: PurchaseInvoiceReconciliationSnapshot, at: Date) {
  return { reconciliationSnapshot: reconciliationSnapshotJson.encode(snapshot), reconciliationSnapshotAt: at };
}

export function confirmedSnapshotOf(invoice: { state: string; reconciliationSnapshot: unknown }) {
  return invoice.state === 'CONFIRMED' ? reconciliationSnapshotJson.decode(invoice.reconciliationSnapshot) : null;
}
