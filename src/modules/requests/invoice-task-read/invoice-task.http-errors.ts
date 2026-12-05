import { HttpStatus } from '@nestjs/common';
import { ApiException } from '../../../infrastructure/http/errors/api.exception';
import { errorExampleOf } from '../../../infrastructure/http/openapi-error-examples';
import { InvoiceTaskNotFoundError } from './invoice-task.errors';

/** Maps invoice task read errors to HTTP ApiExceptions. */
export function toInvoiceTaskApiException(error: unknown): unknown {
  if (error instanceof InvoiceTaskNotFoundError) {
    return new ApiException(HttpStatus.NOT_FOUND, {
      code: 'INVOICE_TASK.NOT_FOUND',
      message: error.message,
    });
  }

  return error;
}

export const INVOICE_TASK_ERROR_EXAMPLES = {
  NOT_FOUND: errorExampleOf(toInvoiceTaskApiException(new InvoiceTaskNotFoundError())),
} as const;
