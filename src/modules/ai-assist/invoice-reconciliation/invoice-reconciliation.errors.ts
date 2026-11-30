export class InvoiceReconciliationNotFoundError extends Error {
  constructor() {
    super('The purchase invoice does not exist.');
  }
}
