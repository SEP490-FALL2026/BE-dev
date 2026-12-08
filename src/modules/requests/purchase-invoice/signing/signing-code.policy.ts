import type { ConfirmationRefusedError } from '../../../identity-access/public/confirmation.errors';
import type { ConfirmationRefusal } from '../../../identity-access/public/confirmation.types';
import { PurchaseInvoiceRefusedError } from '../purchase-invoice.errors';

export const PURCHASE_INVOICE_SIGN_PURPOSE = 'PURCHASE_INVOICE_SIGN';
export const PURCHASE_INVOICE_SIGN_BUCKET = 'purchase-invoice-signing-code' as const;

const REFUSAL_MAP: Record<ConfirmationRefusal, (error: ConfirmationRefusedError) => PurchaseInvoiceRefusedError> = {
  CODE_EXPIRED: () => new PurchaseInvoiceRefusedError('SIGNING_CODE_EXPIRED'),
  SUBJECT_MISMATCH: () => new PurchaseInvoiceRefusedError('SIGNING_CODE_EXPIRED'),
  CODE_LOCKED: () => new PurchaseInvoiceRefusedError('SIGNING_CODE_LOCKED'),
  CODE_INVALID: (e) =>
    new PurchaseInvoiceRefusedError('SIGNING_CODE_INVALID', undefined, { attemptsLeft: e.details?.attemptsLeft }),
  CODE_IN_PROGRESS: () => new PurchaseInvoiceRefusedError('SIGNING_CODE_IN_PROGRESS'),
  RATE_LIMITED: (e) =>
    new PurchaseInvoiceRefusedError('SIGNING_CODE_RATE_LIMITED', undefined, {
      retryAfterSeconds: e.details?.retryAfterSeconds,
    }),
  STATEMENT_NOT_ACCEPTED: () => new PurchaseInvoiceRefusedError('STATEMENT_NOT_ACCEPTED'),
  STATEMENT_OUTDATED: (e) =>
    new PurchaseInvoiceRefusedError('STATEMENT_OUTDATED', undefined, { currentVersion: e.details?.currentVersion }),
  NO_LOGIN_EMAIL: () => new PurchaseInvoiceRefusedError('SIGNING_CODE_EXPIRED', 'SIGNER_EMAIL_MISSING'),
};

/** Maps shared confirmation refusals to the purchase invoice HTTP/domain error codes (SPEC 1.2 §4.7). */
export function mapConfirmationRefusalToInvoice(error: ConfirmationRefusedError): PurchaseInvoiceRefusedError {
  return REFUSAL_MAP[error.reason](error);
}
