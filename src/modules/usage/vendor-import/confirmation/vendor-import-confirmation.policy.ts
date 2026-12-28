import type { BusinessDate } from '../../../../core/business-date';
import type { NewDay } from '../vendor-import.repo';
import type { MatchMethod, NoticeMode, RosterCandidate, StoredRow } from '../vendor-import.types';
import { effectiveWorkspaceOf } from '../workspace/import-workspace.policy';

type RosterProblem =
  | { code: 'ROSTER_REQUIRED' | 'ROSTER_NOT_ALLOWED'; reason?: never }
  | {
      code: 'ROSTER_INVALID';
      reason: 'NOT_A_ROSTER' | 'OTHER_APPLICATION' | 'NOT_COMPLETED' | 'DATE_MISMATCH' | 'WORKSPACE';
    };

export function judgeRoster(input: {
  sourceNeedsRoster: boolean;
  rosterImportIdGiven: boolean;
  roster: RosterCandidate | null;
  applicationId: string;
  coverageTo: BusinessDate;
  workspaceId: string | null;
  serving: readonly { id: string }[];
}): RosterProblem | null {
  const { sourceNeedsRoster, rosterImportIdGiven, roster, applicationId, coverageTo } = input;
  if (!sourceNeedsRoster) return rosterImportIdGiven ? { code: 'ROSTER_NOT_ALLOWED' } : null;
  if (!rosterImportIdGiven) return { code: 'ROSTER_REQUIRED' };
  if (!roster || roster.sourceRowMeaning !== 'MEMBER_LIST' || roster.sourceRetired) {
    return { code: 'ROSTER_INVALID', reason: 'NOT_A_ROSTER' };
  }
  if (roster.applicationId !== applicationId) return { code: 'ROSTER_INVALID', reason: 'OTHER_APPLICATION' };
  if (roster.status !== 'COMPLETED') return { code: 'ROSTER_INVALID', reason: 'NOT_COMPLETED' };
  if (roster.coverageTo !== coverageTo) return { code: 'ROSTER_INVALID', reason: 'DATE_MISMATCH' };
  if (
    effectiveWorkspaceOf(roster.workspaceId, input.serving) !== effectiveWorkspaceOf(input.workspaceId, input.serving)
  ) {
    return { code: 'ROSTER_INVALID', reason: 'WORKSPACE' };
  }

  return null;
}

export interface WindowOfImport {
  id: string;
  from: BusinessDate;
  to: BusinessDate;
}

export interface OverlapDecision {
  otherImportId: string;
  /** The days both reports cover. */
  from: BusinessDate;
  to: BusinessDate;
  /** Who keeps the days of the overlap: the report that covers later, and, when both end the same day, the one confirmed last (`US-08-07` AC-3). */
  winner: 'CURRENT' | 'OTHER';
}

/**
 * How the report being confirmed shares the days with the reports of the same source confirmed before whose windows meet it: in the days
 * they both cover, the report with the larger `coverage_to` wins, and a tie goes to the one confirmed after (this one).
 */
export function planOverlaps(current: WindowOfImport, others: readonly WindowOfImport[]): OverlapDecision[] {
  return others.map((other) => ({
    otherImportId: other.id,
    from: current.from > other.from ? current.from : other.from,
    to: current.to < other.to ? current.to : other.to,
    winner: current.to >= other.to ? 'CURRENT' : 'OTHER',
  }));
}

/**
 * Whether the confirmation may go ahead as far as the holders being told is concerned (`US-08-05` AC-1): the first report of an application
 * needs the IT Admin to say they were told, or that the system tells them; later reports need nothing more because the holders who came after
 * are told by the same confirmation.
 */
export function trackingNoticeIsMissing(firstReport: boolean, notice: NoticeMode | undefined): boolean {
  return firstReport && notice === undefined;
}

/** The types of event still without a class in the rows that will be written: nothing is guessed (`FR-4.11`, `TC-2`). */
export function unmappedEventTypesOf(rows: readonly StoredRow[]): string[] {
  const types = rows
    .filter((row) => row.outcome !== 'INVALID' && row.outcome !== 'NOT_A_PERSON')
    .flatMap((row) => row.cells.days.flatMap((day) => (day.eventClass === null ? [day.eventType ?? ''] : [])));

  return [...new Set(types)].sort();
}

/**
 * The days a confirmed report writes: the days of every row that is a person's or may be (matched or not: who an identifier is, is read
 * later), each once. A row that is wrong, or that is not a person, writes nothing.
 */
export function daysToWrite(rows: readonly StoredRow[]): NewDay[] {
  const seen = new Set<string>();
  const days: NewDay[] = [];
  for (const row of rows) {
    if (row.outcome === 'INVALID' || row.outcome === 'NOT_A_PERSON') continue;
    for (const day of row.cells.days) {
      if (day.eventClass === null) continue;
      const key = `${row.identifierNormalized}|${day.date}|${day.eventClass}`;
      if (seen.has(key)) continue;
      seen.add(key);
      days.push({
        identifierNormalized: row.identifierNormalized,
        date: day.date,
        eventClass: day.eventClass,
        basis: day.basis,
        ...(day.windowFrom === undefined ? {} : { windowFrom: day.windowFrom }),
      });
    }
  }

  return days;
}

/** The mapping a new match writes: the ways the system ties an identifier itself (a mapping already in force, or one made by hand, is not written again). */
export function mappingToWrite(row: StoredRow, existing: ReadonlyMap<string, MatchMethod>): MatchMethod | null {
  if (row.outcome !== 'MATCHED' || row.employeeId === null || row.matchMethod === null) return null;
  if (row.matchMethod === 'MANUAL' || existing.has(row.identifierNormalized)) return null;

  return row.matchMethod;
}

export interface SeatInterval {
  from: BusinessDate;
  /** The day the seat ends, exclusive; null while open. */
  until: BusinessDate | null;
}

export interface ActivitySpan {
  from: BusinessDate;
  to: BusinessDate;
}

/** The activity of a person that no seat covers: the first and the last such day, or null when every day is covered (`FR-4.8`). */
export function uncoveredActivity(
  activity: readonly (BusinessDate | ActivitySpan)[],
  seats: readonly SeatInterval[],
): { first: BusinessDate; last: BusinessDate } | null {
  let gap: { first: BusinessDate; last: BusinessDate } | null = null;
  for (const item of activity) {
    const { from, to } = typeof item === 'string' ? { from: item, to: item } : item;
    if (seats.some((seat) => seat.from <= to && (seat.until === null || from < seat.until))) continue;
    gap ??= { first: from, last: to };
    if (from < gap.first) gap.first = from;
    if (to > gap.last) gap.last = to;
  }

  return gap;
}

/** Whether every day from `first` to `last` falls in one of the seats: what lets a finding of activity with no seat close (`FR-4.8`). */
export function rangeCovered(
  range: { first: BusinessDate; last: BusinessDate },
  seats: readonly SeatInterval[],
): boolean {
  let day = range.first;
  while (day <= range.last) {
    const seat = seats.find(
      (candidate) => candidate.from <= day && (candidate.until === null || day < candidate.until),
    );
    if (!seat) return false;
    if (seat.until === null || seat.until > range.last) return true;
    day = seat.until;
  }

  return true;
}
