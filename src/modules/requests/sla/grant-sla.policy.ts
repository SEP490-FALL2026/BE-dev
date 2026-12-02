import type { BusinessDate } from '../../../core/business-date';
import {
  addWorkingDays,
  instantAtWallClock,
  workingDaysBetween,
  type NonWorkingDates,
} from '../../../core/working-days';
import { approvedAtOf, type ApprovalMomentFacts } from '../access-request/access-request.policy';

const GRANT_STATES: ReadonlySet<string> = new Set(['AWAITING_EXECUTION', 'EXECUTING']);
const END_OF_DAY_MS = 23 * 3_600_000 + 59 * 60_000 + 59 * 1000 + 999;

export interface GrantStanding {
  dueOn: BusinessDate;
  late: boolean;
  overdueWorkingDays: number;
}

/** Whether a request is waiting for or undergoing provisioning and eligible for a grant SLA reminder. */
export function isGrantSubject(state: string, type: string): boolean {
  return GRANT_STATES.has(state) && type !== 'RENEWAL';
}

/** When the grant SLA clock starts: the final approval moment, or `submittedAt` for one-step internal-free requests. */
export function grantStartOf(facts: ApprovalMomentFacts & { submittedAt: Date }): Date {
  return approvedAtOf(facts) ?? facts.submittedAt;
}

/** The business date the grant is due on, counted in working days after `startDay`. */
export function grantDueOn(
  startDay: BusinessDate,
  slaWorkingDays: number,
  nonWorkingDates: NonWorkingDates,
): BusinessDate {
  return addWorkingDays(startDay, slaWorkingDays, nonWorkingDates);
}

/** Date-based standing of a grant against `today`: `dueOn` itself is on time; strictly after `dueOn` is late. */
export function grantStanding(
  dueOn: BusinessDate,
  today: BusinessDate,
  nonWorkingDates: NonWorkingDates,
): GrantStanding {
  const late = today > dueOn;

  return {
    dueOn,
    late,
    overdueWorkingDays: late ? workingDaysBetween(dueOn, today, nonWorkingDates) : 0,
  };
}

/**
 * End-of-day instant of `dueOn` in the organization's time zone, stored in `step_sla_reminders.due_at` (NOT NULL)
 * because grant SLA is evaluated by business date rather than wall-clock time-of-day.
 */
export function grantDueAt(dueOn: BusinessDate, timeZone: string): Date {
  return instantAtWallClock({ date: dueOn, msOfDay: END_OF_DAY_MS }, timeZone);
}
