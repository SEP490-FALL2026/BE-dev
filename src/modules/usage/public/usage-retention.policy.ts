import { addDays, type BusinessDate } from '../../../core/business-date';

/** Both collector and vendor usage data are kept for six calendar months (`QĐ-01`, `FR-10.6`). */
export const USAGE_RETENTION_MONTHS = 6;

/** Usage data of a departed employee is erased on or after last working day + 30 days (`FR-10.6`). */
export const LEAVER_RETENTION_DAYS = 30;

/** Clamp a day absent from the target month to that month's last day. */
export function usageCutoff(today: BusinessDate): BusinessDate {
  const [year, month, day] = today.split('-').map(Number);
  const total = year * 12 + month - 1 - USAGE_RETENTION_MONTHS;
  const cutYear = Math.floor(total / 12);
  const cutMonth = (total % 12) + 1;
  const lastDay = new Date(Date.UTC(cutYear, cutMonth, 0)).getUTCDate();

  return `${String(cutYear).padStart(4, '0')}-${String(cutMonth).padStart(2, '0')}-${String(Math.min(day, lastDay)).padStart(2, '0')}`;
}

/** Latest `effective_on` (last working day) eligible for leaver purge on `today`: `today - 30`. */
export const leaverCutoff = (today: BusinessDate): BusinessDate => addDays(today, -LEAVER_RETENTION_DAYS);
