/**
 * Why a purchase invoice is refused (`PI-1`): the request or subscription it names is not one the IT Admin works (or does not exist), it is not
 * one that can be purchased for, the number is taken, a file is not the person's purchase document, and, when Finance decides, the person who
 * submitted it is the one signing or it was decided already.
 */
export type PurchaseInvoiceRefusal =
  | 'LINK_NOT_FOUND'
  | 'NOT_FOUND'
  | 'REQUEST_NOT_PURCHASABLE'
  | 'SEAT_PURCHASE_REQUIRED'
  | 'SEAT_PURCHASE_INVOICED'
  | 'LOT_ALREADY_INVOICED'
  | 'LINE_ALREADY_INVOICED'
  | 'INVALID_LINE_SELECTION'
  | 'NO_VENDOR'
  | 'NUMBER_TAKEN'
  | 'DOCUMENT_INVALID'
  | 'NOT_RETURNED'
  | 'ALREADY_RESUBMITTED'
  | 'SAME_PERSON'
  | 'NOT_SUBMITTED'
  | 'NO_PLACE'
  | 'NOT_RESPONSIBLE'
  | 'ISSUED_IN_FUTURE'
  | 'SERVICE_MONTH_OUT_OF_RANGE'
  | 'STATEMENT_NOT_ACCEPTED'
  | 'STATEMENT_OUTDATED'
  | 'SIGNING_CODE_REQUIRED'
  | 'SIGNING_CODE_INVALID'
  | 'SIGNING_CODE_EXPIRED'
  | 'SIGNING_CODE_LOCKED'
  | 'SIGNING_CODE_IN_PROGRESS'
  | 'SIGNING_CODE_RATE_LIMITED'
  | 'EXCHANGE_CURRENCY_MISMATCH'
  | 'EXCHANGE_RATE_AFTER_ISSUE'
  | 'EXCHANGE_RATE_NOT_IN_TABLE'
  | 'UNIT_PRICE_REQUIRED'
  | 'TAX_TOTAL_CHANGED';

export interface PurchaseInvoiceRefusalExtra {
  readonly seatPurchaseIds?: readonly string[];
  readonly lineIds?: readonly string[];
  readonly issuedOn?: string;
  readonly today?: string;
  readonly servicePeriodMonth?: string;
  readonly earliest?: string;
  readonly latest?: string;
  readonly currentVersion?: string;
  readonly attemptsLeft?: number;
  readonly retryAfterSeconds?: number;
  readonly currency?: string;
  readonly invoiceCurrency?: string;
  readonly rateDate?: string;
  readonly tableRate?: string | null;
  readonly expectedTotal?: { readonly amount: string; readonly currency: string };
}

export class PurchaseInvoiceRefusedError extends Error {
  constructor(
    readonly reason: PurchaseInvoiceRefusal,
    readonly problem?: string,
    readonly extra?: PurchaseInvoiceRefusalExtra,
  ) {
    super(`The purchase invoice was refused: ${reason}${problem ? ` (${problem})` : ''}.`);
    this.name = 'PurchaseInvoiceRefusedError';
  }

  get seatPurchaseIds(): readonly string[] | undefined {
    return this.extra?.seatPurchaseIds;
  }

  get lineIds(): readonly string[] | undefined {
    return this.extra?.lineIds;
  }
}
