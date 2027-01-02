import { HttpStatus } from '@nestjs/common';
import {
  CurrencyNotSupportedError,
  MoneyOutOfRangeError,
  MoneyScaleExceededError,
} from '../../../core/money/money.errors';
import { ApiException } from '../../../infrastructure/http/errors/api.exception';
import { toMoneyApiException } from '../../../infrastructure/http/errors/money-errors';
import { errorExampleOf } from '../../../infrastructure/http/openapi-error-examples';
import { PurchaseInvoiceRefusedError, type PurchaseInvoiceRefusal } from './purchase-invoice.errors';

const STATUS: Record<PurchaseInvoiceRefusal, HttpStatus> = {
  LINK_NOT_FOUND: HttpStatus.NOT_FOUND,
  NOT_FOUND: HttpStatus.NOT_FOUND,
  REQUEST_NOT_PURCHASABLE: HttpStatus.CONFLICT,
  SEAT_PURCHASE_REQUIRED: HttpStatus.UNPROCESSABLE_ENTITY,
  SEAT_PURCHASE_INVOICED: HttpStatus.CONFLICT,
  LOT_ALREADY_INVOICED: HttpStatus.CONFLICT,
  LINE_ALREADY_INVOICED: HttpStatus.UNPROCESSABLE_ENTITY,
  INVALID_LINE_SELECTION: HttpStatus.UNPROCESSABLE_ENTITY,
  NO_VENDOR: HttpStatus.UNPROCESSABLE_ENTITY,
  NUMBER_TAKEN: HttpStatus.CONFLICT,
  DOCUMENT_INVALID: HttpStatus.UNPROCESSABLE_ENTITY,
  NOT_RETURNED: HttpStatus.CONFLICT,
  ALREADY_RESUBMITTED: HttpStatus.CONFLICT,
  SAME_PERSON: HttpStatus.CONFLICT,
  NOT_SUBMITTED: HttpStatus.CONFLICT,
  NO_PLACE: HttpStatus.CONFLICT,
  NOT_RESPONSIBLE: HttpStatus.FORBIDDEN,
  ISSUED_IN_FUTURE: HttpStatus.UNPROCESSABLE_ENTITY,
  SERVICE_MONTH_OUT_OF_RANGE: HttpStatus.UNPROCESSABLE_ENTITY,
  STATEMENT_NOT_ACCEPTED: HttpStatus.UNPROCESSABLE_ENTITY,
  STATEMENT_OUTDATED: HttpStatus.UNPROCESSABLE_ENTITY,
  SIGNING_CODE_REQUIRED: HttpStatus.UNPROCESSABLE_ENTITY,
  SIGNING_CODE_INVALID: HttpStatus.UNPROCESSABLE_ENTITY,
  SIGNING_CODE_EXPIRED: HttpStatus.UNPROCESSABLE_ENTITY,
  SIGNING_CODE_LOCKED: HttpStatus.UNPROCESSABLE_ENTITY,
  SIGNING_CODE_IN_PROGRESS: HttpStatus.CONFLICT,
  SIGNING_CODE_RATE_LIMITED: HttpStatus.TOO_MANY_REQUESTS,
  EXCHANGE_CURRENCY_MISMATCH: HttpStatus.UNPROCESSABLE_ENTITY,
  EXCHANGE_RATE_AFTER_ISSUE: HttpStatus.UNPROCESSABLE_ENTITY,
  EXCHANGE_RATE_NOT_IN_TABLE: HttpStatus.UNPROCESSABLE_ENTITY,
  UNIT_PRICE_REQUIRED: HttpStatus.UNPROCESSABLE_ENTITY,
  TAX_TOTAL_CHANGED: HttpStatus.UNPROCESSABLE_ENTITY,
};

function detailsOfRefusal(error: PurchaseInvoiceRefusedError): Record<string, unknown> {
  const extra = error.extra;
  return {
    ...(error.problem ? { reason: error.problem } : {}),
    ...(error.seatPurchaseIds ? { seatPurchaseIds: error.seatPurchaseIds } : {}),
    ...(error.lineIds ? { lineIds: error.lineIds } : {}),
    ...(extra?.issuedOn !== undefined ? { issuedOn: extra.issuedOn } : {}),
    ...(extra?.today !== undefined ? { today: extra.today } : {}),
    ...(extra?.servicePeriodMonth !== undefined ? { servicePeriodMonth: extra.servicePeriodMonth } : {}),
    ...(extra?.earliest !== undefined ? { earliest: extra.earliest } : {}),
    ...(extra?.latest !== undefined ? { latest: extra.latest } : {}),
    ...(extra?.currentVersion !== undefined ? { currentVersion: extra.currentVersion } : {}),
    ...(extra?.attemptsLeft !== undefined ? { attemptsLeft: extra.attemptsLeft } : {}),
    ...(extra?.retryAfterSeconds !== undefined ? { retryAfterSeconds: extra.retryAfterSeconds } : {}),
    ...(extra?.currency !== undefined ? { currency: extra.currency } : {}),
    ...(extra?.invoiceCurrency !== undefined ? { invoiceCurrency: extra.invoiceCurrency } : {}),
    ...(extra?.rateDate !== undefined ? { rateDate: extra.rateDate } : {}),
    ...(extra?.tableRate !== undefined ? { tableRate: extra.tableRate } : {}),
    ...(extra?.expectedTotal !== undefined ? { expectedTotal: extra.expectedTotal } : {}),
  };
}

/**
 * Maps the refusals of the routes of purchase invoices to their HTTP answers, an amount or a currency that cannot be read to the shared 422 of
 * money, and leaves the rest to the global filters.
 */
export function toPurchaseInvoiceApiException(error: unknown): unknown {
  if (error instanceof ApiException) return error;
  if (error instanceof PurchaseInvoiceRefusedError) {
    const details = detailsOfRefusal(error);
    return new ApiException(STATUS[error.reason], {
      code: `PURCHASE_INVOICE.${error.reason}`,
      message: error.message,
      ...(Object.keys(details).length > 0 ? { details } : {}),
    });
  }

  return toMoneyApiException(error);
}

const example = (error: Error) => errorExampleOf(toPurchaseInvoiceApiException(error));

/** The answers above as OpenAPI examples, each produced by the mapper that gives it at runtime (OPENAPI-EXAMPLE.1). */
export const PURCHASE_INVOICE_ERROR_EXAMPLES = {
  LINK_NOT_FOUND: example(new PurchaseInvoiceRefusedError('LINK_NOT_FOUND')),
  NOT_FOUND: example(new PurchaseInvoiceRefusedError('NOT_FOUND')),
  REQUEST_NOT_PURCHASABLE: example(new PurchaseInvoiceRefusedError('REQUEST_NOT_PURCHASABLE', 'STATE')),
  SEAT_PURCHASE_REQUIRED: example(
    new PurchaseInvoiceRefusedError('SEAT_PURCHASE_REQUIRED', undefined, { seatPurchaseIds: ['<seat-purchase-id>'] }),
  ),
  SEAT_PURCHASE_INVOICED: example(new PurchaseInvoiceRefusedError('SEAT_PURCHASE_INVOICED')),
  LOT_ALREADY_INVOICED: example(new PurchaseInvoiceRefusedError('LOT_ALREADY_INVOICED')),
  LINE_ALREADY_INVOICED: example(
    new PurchaseInvoiceRefusedError('LINE_ALREADY_INVOICED', undefined, { lineIds: ['<subscription-line-id>'] }),
  ),
  INVALID_LINE_SELECTION: example(new PurchaseInvoiceRefusedError('INVALID_LINE_SELECTION')),
  NO_VENDOR: example(new PurchaseInvoiceRefusedError('NO_VENDOR')),
  NUMBER_TAKEN: example(new PurchaseInvoiceRefusedError('NUMBER_TAKEN')),
  DOCUMENT_INVALID: example(new PurchaseInvoiceRefusedError('DOCUMENT_INVALID', 'NOT_FOUND')),
  NOT_RETURNED: example(new PurchaseInvoiceRefusedError('NOT_RETURNED')),
  ALREADY_RESUBMITTED: example(new PurchaseInvoiceRefusedError('ALREADY_RESUBMITTED')),
  SAME_PERSON: example(new PurchaseInvoiceRefusedError('SAME_PERSON')),
  NOT_SUBMITTED: example(new PurchaseInvoiceRefusedError('NOT_SUBMITTED')),
  NO_PLACE: example(new PurchaseInvoiceRefusedError('NO_PLACE')),
  NOT_RESPONSIBLE: example(new PurchaseInvoiceRefusedError('NOT_RESPONSIBLE')),
  ISSUED_IN_FUTURE: example(
    new PurchaseInvoiceRefusedError('ISSUED_IN_FUTURE', undefined, { issuedOn: '2026-01-02', today: '2026-01-01' }),
  ),
  SERVICE_MONTH_OUT_OF_RANGE: example(
    new PurchaseInvoiceRefusedError('SERVICE_MONTH_OUT_OF_RANGE', undefined, {
      servicePeriodMonth: '2024-01',
      earliest: '2025-01',
      latest: '2027-01',
    }),
  ),
  STATEMENT_NOT_ACCEPTED: example(new PurchaseInvoiceRefusedError('STATEMENT_NOT_ACCEPTED')),
  STATEMENT_OUTDATED: example(
    new PurchaseInvoiceRefusedError('STATEMENT_OUTDATED', undefined, { currentVersion: 'PI-SIGN-1' }),
  ),
  SIGNING_CODE_REQUIRED: example(new PurchaseInvoiceRefusedError('SIGNING_CODE_REQUIRED')),
  SIGNING_CODE_INVALID: example(
    new PurchaseInvoiceRefusedError('SIGNING_CODE_INVALID', undefined, { attemptsLeft: 4 }),
  ),
  SIGNING_CODE_EXPIRED: example(new PurchaseInvoiceRefusedError('SIGNING_CODE_EXPIRED')),
  SIGNING_CODE_LOCKED: example(new PurchaseInvoiceRefusedError('SIGNING_CODE_LOCKED')),
  SIGNING_CODE_IN_PROGRESS: example(new PurchaseInvoiceRefusedError('SIGNING_CODE_IN_PROGRESS')),
  SIGNING_CODE_RATE_LIMITED: example(
    new PurchaseInvoiceRefusedError('SIGNING_CODE_RATE_LIMITED', undefined, { retryAfterSeconds: 60 }),
  ),
  EXCHANGE_CURRENCY_MISMATCH: example(
    new PurchaseInvoiceRefusedError('EXCHANGE_CURRENCY_MISMATCH', undefined, {
      currency: 'EUR',
      invoiceCurrency: 'USD',
    }),
  ),
  EXCHANGE_RATE_AFTER_ISSUE: example(
    new PurchaseInvoiceRefusedError('EXCHANGE_RATE_AFTER_ISSUE', undefined, {
      rateDate: '2026-12-05',
      issuedOn: '2026-12-01',
    }),
  ),
  EXCHANGE_RATE_NOT_IN_TABLE: example(
    new PurchaseInvoiceRefusedError('EXCHANGE_RATE_NOT_IN_TABLE', undefined, {
      currency: 'USD',
      rateDate: '2026-12-01',
      tableRate: '26370.0000000000',
    }),
  ),
  MONEY_SCALE_EXCEEDED: example(new MoneyScaleExceededError(0, 'netAmount')),
  MONEY_OUT_OF_RANGE: example(new MoneyOutOfRangeError('netAmount')),
  CURRENCY_NOT_SUPPORTED: example(new CurrencyNotSupportedError('ZZZ', 'unitPriceOriginal')),
  UNIT_PRICE_REQUIRED: example(new PurchaseInvoiceRefusedError('UNIT_PRICE_REQUIRED')),
  TAX_TOTAL_CHANGED: example(
    new PurchaseInvoiceRefusedError('TAX_TOTAL_CHANGED', undefined, {
      expectedTotal: { amount: '1000000', currency: 'VND' },
    }),
  ),
} as const;
