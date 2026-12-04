export class InvoiceTaskNotFoundError extends Error {
  constructor(id = '') {
    super(id ? `Invoice submission task ${id} was not found.` : 'Invoice submission task was not found.');
    this.name = 'InvoiceTaskNotFoundError';
  }
}
