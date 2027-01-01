import { HttpStatus } from '@nestjs/common';
import {
  FORBIDDEN_EXAMPLE,
  GUARDED_SERVICE_UNAVAILABLE_RESPONSE,
  UNAUTHENTICATED_RESPONSE,
  VALIDATION_EXAMPLE,
  type ErrorResponseDeclaration,
} from '../../../../infrastructure/http/decorators/api-error-responses.decorator';
import type { ErrorExample } from '../../../../infrastructure/http/openapi-error-examples';
import { PURCHASE_INVOICE_ERROR_EXAMPLES as EXAMPLES } from '../purchase-invoice.http-errors';

const AUTH_ERRORS = [UNAUTHENTICATED_RESPONSE, GUARDED_SERVICE_UNAVAILABLE_RESPONSE] as const;

const ROLE_ONLY_FORBIDDEN = {
  status: HttpStatus.FORBIDDEN,
  description: 'Only the IT Admin submits or previews an invoice; the Super Admin does not submit.',
  examples: [FORBIDDEN_EXAMPLE],
} as const;

const NOT_RESPONSIBLE = {
  status: HttpStatus.FORBIDDEN,
  description:
    'The caller is not an IT Admin (FORBIDDEN), or does not answer for this subscription or license lot (PURCHASE_INVOICE.NOT_RESPONSIBLE). For a seat purchase, the IT Admin who recorded it may also preview and submit.',
  examples: [FORBIDDEN_EXAMPLE, EXAMPLES.NOT_RESPONSIBLE],
} as const;

const LINK_NOT_FOUND = {
  status: HttpStatus.NOT_FOUND,
  description:
    'The target does not exist or is outside every department the IT Admin works (PURCHASE_INVOICE.LINK_NOT_FOUND).',
  examples: [EXAMPLES.LINK_NOT_FOUND],
} as const;

const MONEY_EXAMPLES = [EXAMPLES.MONEY_SCALE_EXCEEDED, EXAMPLES.MONEY_OUT_OF_RANGE, EXAMPLES.CURRENCY_NOT_SUPPORTED];
const BASE_422_TEXT =
  'The form is invalid (VALIDATION_ERROR), an amount or currency cannot be read, the issue date is in the future (PURCHASE_INVOICE.ISSUED_IN_FUTURE), the service month is outside ±12 months of the issue date (PURCHASE_INVOICE.SERVICE_MONTH_OUT_OF_RANGE), exchange validation failed, or the software has no vendor (PURCHASE_INVOICE.NO_VENDOR)';
const BASE_422_REST: readonly ErrorExample[] = [
  ...MONEY_EXAMPLES,
  EXAMPLES.ISSUED_IN_FUTURE,
  EXAMPLES.SERVICE_MONTH_OUT_OF_RANGE,
  EXAMPLES.EXCHANGE_CURRENCY_MISMATCH,
  EXAMPLES.EXCHANGE_RATE_AFTER_ISSUE,
  EXAMPLES.EXCHANGE_RATE_NOT_IN_TABLE,
  EXAMPLES.NO_VENDOR,
];

function unprocessable(
  extras: readonly ErrorExample[],
  extraText: string,
  forSubmit: boolean,
): ErrorResponseDeclaration {
  const examples: readonly [ErrorExample, ...ErrorExample[]] = [
    VALIDATION_EXAMPLE,
    ...BASE_422_REST,
    ...extras,
    EXAMPLES.DOCUMENT_INVALID,
  ];
  const suffix = forSubmit
    ? ', or a file is not a finished purchase document of the caller (PURCHASE_INVOICE.DOCUMENT_INVALID)'
    : ', or an optional preview file is not a finished purchase document of the caller (PURCHASE_INVOICE.DOCUMENT_INVALID)';
  return { status: HttpStatus.UNPROCESSABLE_ENTITY, description: `${BASE_422_TEXT}${extraText}${suffix}.`, examples };
}

function conflict(examples: readonly [ErrorExample, ...ErrorExample[]], description: string): ErrorResponseDeclaration {
  return { status: HttpStatus.CONFLICT, description, examples };
}

export const REQUEST_PREVIEW_ERRORS = [
  ...AUTH_ERRORS,
  ROLE_ONLY_FORBIDDEN,
  LINK_NOT_FOUND,
  conflict(
    [EXAMPLES.REQUEST_NOT_PURCHASABLE, EXAMPLES.LOT_ALREADY_INVOICED],
    'Request not purchasable (PURCHASE_INVOICE.REQUEST_NOT_PURCHASABLE) or license lot already confirmed (PURCHASE_INVOICE.LOT_ALREADY_INVOICED).',
  ),
  unprocessable(
    [EXAMPLES.SEAT_PURCHASE_REQUIRED],
    ', or a K2 request must submit via seat-purchase (PURCHASE_INVOICE.SEAT_PURCHASE_REQUIRED)',
    false,
  ),
] as const;

export const REQUEST_SUBMIT_ERRORS = [
  ...AUTH_ERRORS,
  ROLE_ONLY_FORBIDDEN,
  LINK_NOT_FOUND,
  conflict(
    [EXAMPLES.REQUEST_NOT_PURCHASABLE, EXAMPLES.NUMBER_TAKEN, EXAMPLES.LOT_ALREADY_INVOICED],
    'Request not purchasable (PURCHASE_INVOICE.REQUEST_NOT_PURCHASABLE), invoice number taken (NUMBER_TAKEN), or license lot already invoiced (LOT_ALREADY_INVOICED).',
  ),
  unprocessable(
    [EXAMPLES.SEAT_PURCHASE_REQUIRED],
    ', or a K2 request must submit via seat-purchase (PURCHASE_INVOICE.SEAT_PURCHASE_REQUIRED)',
    true,
  ),
] as const;

export const SUBSCRIPTION_PREVIEW_ERRORS = [
  ...AUTH_ERRORS,
  NOT_RESPONSIBLE,
  LINK_NOT_FOUND,
  unprocessable(
    [EXAMPLES.INVALID_LINE_SELECTION, EXAMPLES.LINE_ALREADY_INVOICED, EXAMPLES.UNIT_PRICE_REQUIRED],
    ', or selected lines are invalid or already invoiced, or unit price is required (INVALID_LINE_SELECTION, LINE_ALREADY_INVOICED, UNIT_PRICE_REQUIRED)',
    false,
  ),
] as const;

export const SUBSCRIPTION_SUBMIT_ERRORS = [
  ...AUTH_ERRORS,
  NOT_RESPONSIBLE,
  LINK_NOT_FOUND,
  conflict(
    [EXAMPLES.NUMBER_TAKEN],
    'The vendor already has an unreturned invoice with this number (PURCHASE_INVOICE.NUMBER_TAKEN).',
  ),
  unprocessable(
    [EXAMPLES.INVALID_LINE_SELECTION, EXAMPLES.LINE_ALREADY_INVOICED, EXAMPLES.UNIT_PRICE_REQUIRED],
    ', or selected lines are invalid or already invoiced, or unit price is required (INVALID_LINE_SELECTION, LINE_ALREADY_INVOICED, UNIT_PRICE_REQUIRED)',
    true,
  ),
] as const;

export const SEAT_PURCHASE_PREVIEW_ERRORS = [
  ...AUTH_ERRORS,
  NOT_RESPONSIBLE,
  LINK_NOT_FOUND,
  conflict(
    [EXAMPLES.SEAT_PURCHASE_INVOICED],
    'The seat purchase already has an unreturned invoice (PURCHASE_INVOICE.SEAT_PURCHASE_INVOICED).',
  ),
  unprocessable(
    [EXAMPLES.INVALID_LINE_SELECTION],
    ', or the seat purchase does not belong to the named subscription (INVALID_LINE_SELECTION)',
    false,
  ),
] as const;

export const SEAT_PURCHASE_SUBMIT_ERRORS = [
  ...AUTH_ERRORS,
  NOT_RESPONSIBLE,
  LINK_NOT_FOUND,
  conflict(
    [EXAMPLES.SEAT_PURCHASE_INVOICED, EXAMPLES.NUMBER_TAKEN],
    'Seat purchase already invoiced (PURCHASE_INVOICE.SEAT_PURCHASE_INVOICED) or invoice number taken (NUMBER_TAKEN).',
  ),
  unprocessable(
    [EXAMPLES.INVALID_LINE_SELECTION],
    ', or the seat purchase does not belong to the named subscription (INVALID_LINE_SELECTION)',
    true,
  ),
] as const;

export const LICENSE_LOT_PREVIEW_ERRORS = [
  ...AUTH_ERRORS,
  NOT_RESPONSIBLE,
  LINK_NOT_FOUND,
  conflict(
    [EXAMPLES.LOT_ALREADY_INVOICED],
    'The license lot already has a confirmed invoice (PURCHASE_INVOICE.LOT_ALREADY_INVOICED).',
  ),
  unprocessable([], '', false),
] as const;

export const LICENSE_LOT_SUBMIT_ERRORS = [
  ...AUTH_ERRORS,
  NOT_RESPONSIBLE,
  LINK_NOT_FOUND,
  conflict(
    [EXAMPLES.LOT_ALREADY_INVOICED, EXAMPLES.NUMBER_TAKEN],
    'License lot already invoiced or awaiting signature (PURCHASE_INVOICE.LOT_ALREADY_INVOICED) or invoice number taken (NUMBER_TAKEN).',
  ),
  unprocessable([], '', true),
] as const;
