import { addDays, businessDateAt, type BusinessDate } from '../../../../core/business-date';
import { addWorkingDays, subtractWorkingDays, type NonWorkingDates } from '../../../../core/working-days';

export const PURCHASE_INVOICE_CONFIRM_WORKING_DAYS_PARAM = 'PURCHASE_INVOICE_CONFIRM_WORKING_DAYS';

export function nonWorkingWindowDays(workingDays: number): number {
  return 2 * workingDays + 30;
}

export function nonWorkingBoundsAround(
  today: BusinessDate,
  workingDays: number,
): { from: BusinessDate; to: BusinessDate } {
  const span = nonWorkingWindowDays(workingDays);
  return { from: addDays(today, -span), to: addDays(today, span) };
}

export function confirmDueOnOf(
  submittedAt: Date,
  workingDays: number,
  nonWorking: NonWorkingDates,
  timeZone: string,
): BusinessDate {
  return addWorkingDays(businessDateAt(submittedAt, timeZone), workingDays, nonWorking);
}

export function isConfirmOverdue(state: string, dueOn: BusinessDate, today: BusinessDate): boolean {
  return state === 'SUBMITTED' && today > dueOn;
}

export function confirmDueSummaryOf(
  row: { state: string; submittedAt: Date },
  workingDays: number,
  nonWorking: NonWorkingDates,
  timeZone: string,
  today: BusinessDate,
): { confirmDueOn: BusinessDate | null; confirmOverdue: boolean } {
  if (row.state !== 'SUBMITTED') return { confirmDueOn: null, confirmOverdue: false };
  const confirmDueOn = confirmDueOnOf(row.submittedAt, workingDays, nonWorking, timeZone);
  return { confirmDueOn, confirmOverdue: isConfirmOverdue(row.state, confirmDueOn, today) };
}

/**
 * Exact UTC instant of `00:00:00` on `day` in `timeZone`.
 * Any SUBMITTED invoice with `submittedAt < startOfBusinessDayUtc(cutoff, tz)` has `businessDateAt(submittedAt, tz) < cutoff`.
 */
export function startOfBusinessDayUtc(day: BusinessDate, timeZone: string): Date {
  const guess = new Date(`${day}T00:00:00.000Z`);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(guess);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
  const asUtc = Date.UTC(
    Number(get('year')),
    Number(get('month')) - 1,
    Number(get('day')),
    Number(get('hour')),
    Number(get('minute')),
    Number(get('second')),
  );
  const offsetMs = asUtc - guess.getTime();
  return new Date(guess.getTime() - offsetMs);
}

export function overdueCutoffUtc(
  today: BusinessDate,
  workingDays: number,
  nonWorking: NonWorkingDates,
  timeZone: string,
): Date {
  const cutoffDay = subtractWorkingDays(today, workingDays, nonWorking);
  return startOfBusinessDayUtc(cutoffDay, timeZone);
}
