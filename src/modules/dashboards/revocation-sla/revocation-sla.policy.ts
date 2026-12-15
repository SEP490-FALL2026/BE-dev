import { addDays, type BusinessDate } from '../../../core/business-date';
import { workingDaysBetween, type NonWorkingDates } from '../../../core/working-days';

/**
 * The SLA of revocations for departures, transfers, and standalone revocation tasks (SPEC P22, §3.8): an operational figure, not a KPI.
 * A unit is one departure (`OFFBOARDING`), one transfer (`TRANSFER`), or one standalone revocation task (`TASK`). It is on time when its
 * last task completes on or before `dueOn`. Pure: no store, no clock.
 */
export type SlaSource = 'OFFBOARDING' | 'TRANSFER' | 'TASK';

export interface SlaUnit {
  source: SlaSource;
  id: string;
  departmentId: string | null;
  /** The first day of the window of the revocations. */
  startOn: BusinessDate;
  /** The day the IT Admin has until: stored on the case for a departure, earliest `TRANSFER` reason `due_on` (or `effectiveOn`) for a transfer, or `due_on` for a standalone task. */
  dueOn: BusinessDate;
  /** A right of the person is left with no completed task, whether or not a task was opened for it and whatever the day (`QĐ-110c`); always false for a transfer or standalone task. */
  rightsLeft: boolean;
}

export type SlaTaskStatus = 'QUEUED' | 'RETRY_SCHEDULED' | 'IN_PROGRESS' | 'FAILED' | 'COMPLETED';

/** A task of revocation the unit opened that is still to be done or was completed. A task cancelled or closed as failed is not one of them. */
export interface SlaTask {
  status: SlaTaskStatus;
  completedOn: BusinessDate | null;
  responsibleEmployeeId: string | null;
}

export interface SlaContext {
  today: BusinessDate;
  nonWorking: NonWorkingDates;
  /** The departures past their deadline with a right left without a completed task: the very set the list of departures gives for `revocationOverdue=true`. */
  lateCaseIds: ReadonlySet<string>;
}

/** `FINISHED`: every task is done. `OVERDUE_OPEN`: past the deadline with something left. `OPEN`: still in time, or with nothing to measure yet. */
export interface SlaOutcome {
  unit: SlaUnit;
  state: 'FINISHED' | 'OVERDUE_OPEN' | 'OPEN';
  completedOn: BusinessDate | null;
  onTime: boolean | null;
  /** The working days of the window it took, the first one counted as day 1; 0 when it was done before the window opened. */
  workingDays: number | null;
  /** The IT Admin the tasks were given to: the first one they name; none when no task names one. */
  itAdminId: string | null;
}

export function outcomeOf(unit: SlaUnit, tasks: readonly SlaTask[], context: SlaContext): SlaOutcome {
  const completed = tasks.filter((task) => task.status === 'COMPLETED');
  const stillOpen = tasks.length - completed.length;
  // A departure whose case is in the set has a right left without a completed task, whether or not a task was opened for it (QĐ-110c).
  const late = unit.source === 'OFFBOARDING' && context.lateCaseIds.has(unit.id);
  const itAdminId = tasks.map((task) => task.responsibleEmployeeId).find((id) => id !== null) ?? null;
  const base = { unit, itAdminId };

  // Finished only when no right is left, before the deadline as after it: a day that passes must never turn a finished unit into an overdue one.
  if (completed.length > 0 && stillOpen === 0 && !late && !unit.rightsLeft) {
    const completedOn = completed.reduce(
      (last, task) => (task.completedOn !== null && task.completedOn > last ? task.completedOn : last),
      '0000-00-00',
    );

    return {
      ...base,
      state: 'FINISHED',
      completedOn,
      onTime: completedOn <= unit.dueOn,
      workingDays: workingDaysBetween(addDays(unit.startOn, -1), completedOn, context.nonWorking),
    };
  }
  // A transfer is overdue by its open tasks (the sweeper opens one for every right); a departure by the same reading as the list of departures.
  const overdue = context.today > unit.dueOn && (unit.source === 'OFFBOARDING' ? late : stillOpen > 0);

  return { ...base, state: overdue ? 'OVERDUE_OPEN' : 'OPEN', completedOn: null, onTime: null, workingDays: null };
}

/** The median of a list; null for none, the mean of the two in the middle for an even count. */
export function medianOf(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);

  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

export interface SlaFigures {
  completed: number;
  onTime: number;
  overdueOpen: number;
  medianWorkingDays: number | null;
  /** The share of the units judged (finished, or open past the deadline) that were on time, between 0 and 1; null when none was judged. */
  onTimeRate: number | null;
}

export function summaryOf(outcomes: readonly SlaOutcome[]): SlaFigures {
  const finished = outcomes.filter((outcome) => outcome.state === 'FINISHED');
  const onTime = finished.filter((outcome) => outcome.onTime).length;
  const overdueOpen = outcomes.filter((outcome) => outcome.state === 'OVERDUE_OPEN').length;
  const judged = finished.length + overdueOpen;

  return {
    completed: finished.length,
    onTime,
    overdueOpen,
    medianWorkingDays: medianOf(finished.flatMap((outcome) => outcome.workingDays ?? [])),
    onTimeRate: judged === 0 ? null : onTime / judged,
  };
}

export type SlaGroupBy = 'itAdmin' | 'department';

export interface SlaRow extends SlaFigures {
  /** The IT Admin or the department; null for the units no task names an IT Admin for, or no department. */
  id: string | null;
}

/** The figures of each group, the groups with the most overdue first and then by id (the group with no id last), so the order never changes between two reads. */
export function rowsOf(outcomes: readonly SlaOutcome[], groupBy: SlaGroupBy): SlaRow[] {
  const groups = new Map<string | null, SlaOutcome[]>();
  for (const outcome of outcomes) {
    const key = groupBy === 'department' ? outcome.unit.departmentId : outcome.itAdminId;
    groups.set(key, [...(groups.get(key) ?? []), outcome]);
  }

  return [...groups]
    .map(([id, members]) => ({ id, ...summaryOf(members) }))
    .sort(
      (a, b) =>
        b.overdueOpen - a.overdueOpen ||
        (a.id === null ? 1 : 0) - (b.id === null ? 1 : 0) ||
        (a.id ?? '').localeCompare(b.id ?? ''),
    );
}
