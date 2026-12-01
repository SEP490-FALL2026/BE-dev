import type { BusinessDate } from '../../../../core/business-date';

export type InvoiceDatesRefusal =
  | { readonly reason: 'ISSUED_IN_FUTURE'; readonly issuedOn: BusinessDate; readonly today: BusinessDate }
  | {
      readonly reason: 'SERVICE_MONTH_OUT_OF_RANGE';
      readonly servicePeriodMonth: string;
      readonly earliest: string;
      readonly latest: string;
    };

/**
 * Checks that a purchase invoice is not dated in the future and that its service month stays within ±12 months
 * of the issue month, inclusive.
 */
export function invoiceDatesRefusal(input: {
  issuedOn: BusinessDate;
  servicePeriodMonth: string;
  today: BusinessDate;
}): InvoiceDatesRefusal | null {
  if (input.issuedOn > input.today) {
    return { reason: 'ISSUED_IN_FUTURE', issuedOn: input.issuedOn, today: input.today };
  }
  const issuedYear = Number(input.issuedOn.slice(0, 4));
  const issuedMonth = input.issuedOn.slice(5, 7);
  const earliest = `${String(issuedYear - 1).padStart(4, '0')}-${issuedMonth}`;
  const latest = `${String(issuedYear + 1).padStart(4, '0')}-${issuedMonth}`;
  if (input.servicePeriodMonth < earliest || input.servicePeriodMonth > latest) {
    return {
      reason: 'SERVICE_MONTH_OUT_OF_RANGE',
      servicePeriodMonth: input.servicePeriodMonth,
      earliest,
      latest,
    };
  }

  return null;
}
