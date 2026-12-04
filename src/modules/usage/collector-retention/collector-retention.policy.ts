import type { BusinessDate } from '../../../core/business-date';

/** Matches LOOK_BACK_MONTHS in devices: collector data is kept for six calendar months. */
export const COLLECTOR_RETENTION_MONTHS = 6;

/** Clamp a day absent from the target month to that month's last day. */
export function collectorCutoff(today: BusinessDate): BusinessDate {
  const [year, month, day] = today.split('-').map(Number);
  const total = year * 12 + month - 1 - COLLECTOR_RETENTION_MONTHS;
  const cutYear = Math.floor(total / 12);
  const cutMonth = (total % 12) + 1;
  const lastDay = new Date(Date.UTC(cutYear, cutMonth, 0)).getUTCDate();

  return `${String(cutYear).padStart(4, '0')}-${String(cutMonth).padStart(2, '0')}-${String(Math.min(day, lastDay)).padStart(2, '0')}`;
}
