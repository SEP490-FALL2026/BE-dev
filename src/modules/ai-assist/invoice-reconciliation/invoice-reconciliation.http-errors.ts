import { HttpStatus } from '@nestjs/common';
import { ApiException } from '../../../infrastructure/http/errors/api.exception';
import { InvoiceReconciliationNotFoundError } from './invoice-reconciliation.errors';

export function toInvoiceReconciliationApiException(error: unknown): unknown {
  return error instanceof InvoiceReconciliationNotFoundError
    ? new ApiException(HttpStatus.NOT_FOUND, { code: 'PURCHASE_INVOICE.NOT_FOUND', message: error.message })
    : error;
}
