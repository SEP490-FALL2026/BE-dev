export class InvoiceReadingError extends Error {
  constructor(
    readonly code: 'DOCUMENT_NOT_FOUND' | 'FILE_TOO_LARGE' | 'NOT_FOUND' | 'RATE_LIMITED',
    readonly retryAfterSeconds?: number,
  ) {
    super(code);
  }
}

export class InvoiceSourceUnavailable extends Error {}
export class InvoiceReadingClaimLost extends Error {}
