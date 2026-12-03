import { addDays, weekBoundsOf, type BusinessDate } from '../../../core/business-date';

/** The working days the assignee has to record an outcome, counted after the day the task is opened (Q-1). */
export const STOCK_IDLE_TASK_WORKING_DAYS = 5;

/** Whether an open task is reminded on `today`: the first day after its due day, and then every Monday (Q-5). Pure. */
export function overdueReminderDue(today: BusinessDate, dueOn: BusinessDate): boolean {
  if (today <= dueOn) return false;

  return today === addDays(dueOn, 1) || weekBoundsOf(today).start === today;
}
