import type { BusinessDate } from '../../../core/business-date';
import { fiscalYearOf } from '../../../core/fiscal-year';
import { calendarMonthsIn, monthsBeginningIn } from '../../../core/term-limit';

export interface SettledNextYear {
  months: number;
  amountMinor: bigint;
  monthlyMinor: bigint;
  extraMonths: number;
  grantedOn: BusinessDate | null;
}

interface SettlementInput {
  kind: 'K1' | 'K2';
  year: number;
  approvedMonths: number;
  savedMonths: number;
  invoicedMonthsBeforeGrant: number;
  monthlyMinor: bigint;
  grantedOn: BusinessDate | null;
  lastDay: BusinessDate | null;
}

interface ApprovedK1Use {
  invoicedMonthsBeforeGrant: number;
  grantedOn: BusinessDate | null;
  lastDay: BusinessDate | null;
  approvalYear: number;
}

/** Recomputes the months to keep from the approval's quantities and the seat's recorded term. */
export function settledNextYearOf(input: SettlementInput): SettledNextYear {
  const { year, kind, grantedOn, lastDay } = input;
  const approvalYear = year - 1;
  const used =
    kind === 'K1' ? approvalMonthsOfK1({ ...input, approvalYear }) : calendarMonthsUsed(grantedOn, approvalYear);
  const firstDay = `${year}-01-01`;
  const available =
    kind === 'K1'
      ? monthsBeginningIn({ start: grantedOn ?? firstDay, end: lastDay, year })
      : calendarMonthsIn({ start: firstDay, lastHeldOn: lastDay, year });
  const months = Math.max(0, Math.min(input.approvedMonths - used, available));
  return {
    months,
    amountMinor: BigInt(months) * input.monthlyMinor,
    monthlyMinor: input.monthlyMinor,
    extraMonths: Math.max(0, months - input.savedMonths),
    grantedOn,
  };
}

function calendarMonthsUsed(grantedOn: BusinessDate | null, year: number): number {
  if (grantedOn === null || fiscalYearOf(grantedOn) !== year) return 0;
  return calendarMonthsIn({ start: grantedOn, lastHeldOn: null, year });
}

function approvalMonthsOfK1(input: ApprovedK1Use): number {
  const { grantedOn, lastDay, approvalYear, invoicedMonthsBeforeGrant } = input;
  if (grantedOn === null || fiscalYearOf(grantedOn) !== approvalYear) return invoicedMonthsBeforeGrant;
  return invoicedMonthsBeforeGrant + monthsBeginningIn({ start: grantedOn, end: lastDay, year: approvalYear });
}

/** The unused part of the last approval year's K1 hold after the actual grant and signed invoices. */
export function unusedApprovalMonthsOf(input: ApprovedK1Use & { heldMonths: number }): number {
  return Math.max(0, input.heldMonths - approvalMonthsOfK1(input));
}

/** The actual months kept after clipping the projected hold to the right's latest usable day. */
export function settledSeatMonthsOf(input: {
  kind: 'K1' | 'K2';
  year: number;
  months: number;
  grantedOn: BusinessDate | null;
  lastDay: BusinessDate | null;
}): number[] {
  const firstDay = `${input.year}-01-01`;
  const anchor = input.grantedOn ?? firstDay;
  const available =
    input.kind === 'K1'
      ? monthsBeginningIn({ start: anchor, end: input.lastDay, year: input.year })
      : calendarMonthsIn({ start: firstDay, lastHeldOn: input.lastDay, year: input.year });
  const firstMonth = input.kind === 'K1' && fiscalYearOf(anchor) === input.year ? Number(anchor.slice(5, 7)) : 1;
  return Array.from({ length: Math.min(input.months, available) }, (_, index) => firstMonth + index);
}

export function monthsOfAmount(amountMinor: bigint, monthlyMinor: bigint): number | null {
  if (amountMinor < 0n || monthlyMinor <= 0n || amountMinor % monthlyMinor !== 0n) return null;
  const months = Number(amountMinor / monthlyMinor);
  return Number.isSafeInteger(months) ? months : null;
}
