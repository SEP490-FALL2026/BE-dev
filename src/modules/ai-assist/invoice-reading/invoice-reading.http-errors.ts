import { HttpStatus } from '@nestjs/common';
import { ApiException } from '../../../infrastructure/http/errors/api.exception';
import { toUnavailableApiException } from '../../../infrastructure/http/errors/service-unavailable';
import { InvoiceReadingError } from './invoice-reading.errors';
import { toAiInvocationApiException } from '../invocation/invocation.http-errors';

const replies = {
  DOCUMENT_NOT_FOUND: [
    HttpStatus.NOT_FOUND,
    'INVOICE_READING.DOCUMENT_NOT_FOUND',
    'There is no such uploaded invoice file.',
  ],
  FILE_TOO_LARGE: [
    HttpStatus.UNPROCESSABLE_ENTITY,
    'INVOICE_READING.FILE_TOO_LARGE',
    'The invoice file exceeds 5 MiB.',
  ],
  NOT_FOUND: [HttpStatus.NOT_FOUND, 'INVOICE_READING.NOT_FOUND', 'There is no such invoice reading.'],
  RATE_LIMITED: [
    HttpStatus.TOO_MANY_REQUESTS,
    'AI.RATE_LIMITED',
    'The account has reached its hourly invoice reading limit.',
  ],
} as const;

export function toInvoiceReadingApiException(error: unknown): unknown {
  if (error instanceof InvoiceReadingError) {
    const [status, code, message] = replies[error.code];
    const retryAfterSeconds = error.retryAfterSeconds;
    return new ApiException(status, {
      code,
      message,
      ...(error.code === 'RATE_LIMITED' && retryAfterSeconds !== undefined ? { details: { retryAfterSeconds } } : {}),
    });
  }
  return (
    toAiInvocationApiException(error, 'Invoice reading is switched off.') ?? toUnavailableApiException(error) ?? error
  );
}
