import { compareSeatLockOrder } from '../../../core/seat-lock-order';
import { addDays, type BusinessDate } from '../../../core/business-date';
import { addWorkingDays, type NonWorkingDates } from '../../../core/working-days';
import { firstDayRefused } from '../departure-deadline/block-moment.policy';
import { groundsNoteRefusal } from '../personnel-grounds.policy';
import type { AccessBlockMode, OffboardingState } from './offboarding.types';

/** What the policy refuses, as a semantic code (`OFFBOARDING_CASE.<code>` on the wire) and the facts a person needs to put it right. */
export interface OffboardingRefusal {
  code: string;
  details?: Record<string, unknown>;
}

/**
 * The first day the person is no longer a member of the department (and no longer its head). A planned handover ends the day after
 * the last working day; a departure blocked now never ends a placement on its first day (`US-03-04` AC-18), and one whose last
 * working day is past is not written into the past (the day it is recorded at the earliest).
 */
export function departureEffectiveOn(facts: {
  lastWorkingDay: BusinessDate;
  blockNow: boolean;
  today: BusinessDate;
  placementFrom: BusinessDate | null;
}): BusinessDate {
  const after = addDays(facts.lastWorkingDay, 1);
  if (!facts.blockNow) return after;
  const floors = [after, facts.today, ...(facts.placementFrom ? [addDays(facts.placementFrom, 1)] : [])];

  return floors.reduce((latest, day) => (day > latest ? day : latest));
}

/** The day the old column `handover_due_on` of a planned departure holds: the last working day less one working day (no handover is confirmed by it any more, `QĐ-110g`). */
export function handoverDueOn(lastWorkingDay: BusinessDate, nonWorkingDates: NonWorkingDates): BusinessDate {
  return addWorkingDays(lastWorkingDay, -1, nonWorkingDates);
}

export interface LastDayFacts {
  today: BusinessDate;
  hireDate: BusinessDate;
  /** The first day of the placement the person is in. */
  placementFrom: BusinessDate | null;
}

/** Whether `day` can be the last working day of a planned handover (`AC-2`): there is one, and it is neither before the person came nor already past. */
function plannedDayRefusal(day: BusinessDate | undefined, facts: LastDayFacts): OffboardingRefusal | null {
  if (day === undefined || day.trim() === '') return { code: 'LAST_WORKING_DAY_REQUIRED' };
  if (day < facts.hireDate) return { code: 'LAST_WORKING_DAY_INVALID', details: { reason: 'BEFORE_HIRE_DATE' } };
  if (facts.placementFrom !== null && day < facts.placementFrom)
    return {
      code: 'LAST_WORKING_DAY_INVALID',
      details: { reason: 'BEFORE_PLACEMENT_START', placementFrom: facts.placementFrom },
    };
  if (day < facts.today)
    return { code: 'LAST_WORKING_DAY_INVALID', details: { reason: 'IN_PAST', today: facts.today } };

  return null;
}

/**
 * The last working day a departure is judged on (`QĐ-110b`): one blocked now works to the end of the day it is recorded, so it is today
 * when none is given; a planned handover has no day to guess, and what was given is judged as it is (a day that is not today is refused
 * for the departure blocked now by {@link recordRefusal}, not corrected here).
 */
export function lastWorkingDayOf(
  accessBlockMode: AccessBlockMode,
  given: BusinessDate | undefined,
  today: BusinessDate,
): BusinessDate | undefined {
  if (accessBlockMode === 'WITH_LAST_DAY') return given;

  return given === undefined || given.trim() === '' ? today : given;
}

/**
 * The first thing asked of a departure blocked now, before the person is read or anything is locked (`QĐ-110b`, S2): its last working day is
 * the day it is recorded. A day left out is today; any other day is refused with the reason `BLOCK_NOW_DAY_IS_TODAY`. A planned handover
 * has nothing to judge here.
 */
export function blockNowDayIsTodayRefusal(
  accessBlockMode: AccessBlockMode,
  day: BusinessDate | undefined,
  today: BusinessDate,
): OffboardingRefusal | null {
  if (accessBlockMode !== 'BLOCK_NOW') return null;
  const chosen = day === undefined || day.trim() === '' ? today : day;

  return chosen === today
    ? null
    : { code: 'LAST_WORKING_DAY_INVALID', details: { reason: 'BLOCK_NOW_DAY_IS_TODAY', today } };
}

/**
 * A departure blocked now: its last working day is the day it is recorded, not before the person came or the placement began (the day
 * itself is also asked early by {@link blockNowDayIsTodayRefusal}, so this keeps the record policy whole on its own).
 */
function blockNowDayRefusal(day: BusinessDate | undefined, facts: LastDayFacts): OffboardingRefusal | null {
  const early = blockNowDayIsTodayRefusal('BLOCK_NOW', day, facts.today);
  if (early) return early;
  const chosen = day === undefined || day.trim() === '' ? facts.today : day;
  if (chosen < facts.hireDate) return { code: 'LAST_WORKING_DAY_INVALID', details: { reason: 'BEFORE_HIRE_DATE' } };
  if (facts.placementFrom !== null && chosen < facts.placementFrom)
    return {
      code: 'LAST_WORKING_DAY_INVALID',
      details: { reason: 'BEFORE_PLACEMENT_START', placementFrom: facts.placementFrom },
    };

  return null;
}

export interface RecordFacts extends LastDayFacts {
  lastWorkingDay: BusinessDate | undefined;
  accessBlockMode: AccessBlockMode;
  employee: { status: 'ACTIVE' | 'TERMINATED'; workState: 'WORKING' | 'ON_LONG_LEAVE' | 'HANDING_OVER' | 'LEFT' };
  groundsNote: string | undefined;
  /** The transfer of the person that waits, if any. */
  pendingTransfer: { id: string; effectiveOn: BusinessDate } | null;
  /** The Super Admin confirmed that the transfer that waits is cancelled with the departure. */
  cancelPendingTransfer: boolean;
  /** The id of another waiting transfer that names this person to follow the head of its department, or null. */
  namedAsSuccessor: string | null;
  /** How the head of the department the person leaves is provided for on the day they stop being its head; null when it is fine or not needed. */
  successor: OffboardingRefusal | null;
}

/**
 * Whether a departure may be recorded (`US-03-04` AC-2, AC-8, AC-18, AC-23, AC-29, `US-03-01` AC-21), the first thing that is wrong
 * winning in the order a person would fix it: the person works for the organization and has no handover yet, the last working day,
 * the basis, the transfer that waits, and who follows the head. Who may act is the service's, not asked here.
 */
export function recordRefusal(facts: RecordFacts): OffboardingRefusal | null {
  const { employee } = facts;
  if (employee.status === 'TERMINATED' || employee.workState === 'LEFT') return { code: 'EMPLOYEE_LEFT' };
  if (employee.workState === 'HANDING_OVER') return { code: 'ALREADY_HANDING_OVER' };
  const day =
    facts.accessBlockMode === 'BLOCK_NOW'
      ? blockNowDayRefusal(facts.lastWorkingDay, facts)
      : plannedDayRefusal(facts.lastWorkingDay, facts);
  if (day) return day;
  const grounds = groundsFault(facts.groundsNote);
  if (grounds) return grounds;

  const transfer = pendingTransferRefusal(
    facts.pendingTransfer,
    lastWorkingDayOf(facts.accessBlockMode, facts.lastWorkingDay, facts.today) as BusinessDate,
    facts.cancelPendingTransfer,
  );
  if (transfer) return transfer;
  if (facts.namedAsSuccessor !== null) {
    return { code: 'PENDING_EVENT_EXISTS', details: { kind: 'HEAD_HANDOVER', eventId: facts.namedAsSuccessor } };
  }

  return facts.successor;
}

/**
 * The transfer of the person that waits: when the last working day falls before it takes effect the transfer never happens, and the
 * caller confirms it is cancelled (the reason is the standard one); on or after that day the transfer wins and the departure is refused.
 */
export function pendingTransferRefusal(
  pending: { id: string; effectiveOn: BusinessDate } | null,
  lastWorkingDay: BusinessDate,
  cancelRequested: boolean,
): OffboardingRefusal | null {
  if (!pending) return null;
  if (lastWorkingDay >= pending.effectiveOn) {
    return {
      code: 'PENDING_EVENT_EXISTS',
      details: { kind: 'TRANSFER', effectiveOn: pending.effectiveOn, eventId: pending.id },
    };
  }

  return cancelRequested ? null : { code: 'TRANSFER_CANCELLATION_REQUIRED' };
}

/** The basis as a refusal of the departure flow: the box empty or too long, or the code of a notice. Null when it is fine. */
function groundsFault(groundsNote: string | undefined | null): OffboardingRefusal | null {
  const found = groundsNoteRefusal(groundsNote);

  return found ? { code: found.reason } : null;
}

export interface ChangeLastDayFacts extends LastDayFacts {
  state: OffboardingState;
  accessBlockMode: AccessBlockMode;
  groundsNote?: string | undefined;
  currentLastWorkingDay: BusinessDate;
  newLastWorkingDay: BusinessDate;
  reason: string;
  successor: OffboardingRefusal | null;
  accountLocked: boolean;
  revocationCount: number;
}

/** The refusal that is the same for every command that only a handover under way takes: the case is the wrong state. */
export function notHandingOverRefusal(state: OffboardingState): OffboardingRefusal | null {
  if (state === 'LEFT') return { code: 'CASE_LEFT' };
  if (state === 'CANCELLED') return { code: 'NOT_HANDING_OVER' };

  return null;
}

/**
 * Whether the last working day of a handover under way may move (`US-03-04` AC-14, AC-22, AC-29): not for a case blocked now, whose
 * last working day is the day it was recorded (`QĐ-110b`, 409 `BLOCK_NOW_LAST_DAY_FIXED`, also once it has left), not once today is past
 * the old one (only a cancellation or the departure itself is left), with a reason, to a day that is today or later and not before the
 * person came, and the head of the department is judged again on the new day. A cancelled case is not a handover under way, whatever its mode.
 */
export function changeLastDayRefusal(facts: ChangeLastDayFacts): OffboardingRefusal | null {
  if (facts.state === 'CANCELLED') return notHandingOverRefusal(facts.state);
  if (facts.accessBlockMode === 'BLOCK_NOW') return { code: 'BLOCK_NOW_LAST_DAY_FIXED' };
  const state = notHandingOverRefusal(facts.state);
  if (state) return state;
  if (facts.today > facts.currentLastWorkingDay)
    return { code: 'LAST_DAY_ALREADY_PASSED', details: { lastWorkingDay: facts.currentLastWorkingDay } };
  const { accountLocked, revocationCount } = facts;
  if (accountLocked || revocationCount > 0)
    return { code: 'REVOCATION_STARTED', details: { accountLocked, revocationCount } };
  if (facts.reason.trim() === '') return { code: 'REASON_REQUIRED' };
  const basis = groundsFault(facts.groundsNote);
  if (basis) return basis;
  const day = plannedDayRefusal(facts.newLastWorkingDay, facts);
  if (day) return day;
  if (facts.newLastWorkingDay === facts.currentLastWorkingDay) return { code: 'NO_CHANGE' };

  return facts.successor;
}

/** Whether a handover under way may be cancelled (`US-03-04` AC-15, `S-10`): a reason and a basis. */
export function cancelRefusal(facts: {
  state: OffboardingState;
  reason: string;
  groundsNote?: string | undefined;
}): OffboardingRefusal | null {
  const state = notHandingOverRefusal(facts.state);
  if (state) return state;
  if (facts.reason.trim() === '') return { code: 'REASON_REQUIRED' };

  return groundsFault(facts.groundsNote);
}

/**
 * Whether the handover may become the departure (`US-03-04` AC-3, AC-10, `Q-04` B): on the last working day or after it, never before.
 * To leave sooner, move the last working day (`QĐ-48a`). The person left on the last working day, whenever it is marked.
 */
export function markLeftRefusal(facts: {
  state: OffboardingState;
  today: BusinessDate;
  lastWorkingDay: BusinessDate;
}): OffboardingRefusal | null {
  const state = notHandingOverRefusal(facts.state);
  if (state) return state;
  if (facts.today < facts.lastWorkingDay)
    return { code: 'LAST_WORKING_DAY_AHEAD', details: { lastWorkingDay: facts.lastWorkingDay } };

  return null;
}

/** Whether the departure is `LEFT` the moment it is recorded: blocked now, with a last working day that is today or past (`US-03-04` AC-18). */
export function leavesAtOnce(facts: {
  accessBlockMode: AccessBlockMode;
  lastWorkingDay: BusinessDate;
  today: BusinessDate;
}): boolean {
  return facts.accessBlockMode === 'BLOCK_NOW' && facts.lastWorkingDay <= facts.today;
}

/** The block the departure put on the access of the person (`employee_access_blocks`), as far as the cases need it. */
export interface DepartureBlock {
  blockedFrom: BusinessDate;
  /** The case that wrote the block; a block of another case is not this case's to show. */
  sourceCaseId?: string | null;
}

/** The block this case wrote, or null: the block of the person may belong to an earlier case (a cancelled one kept it in force). */
export function ownBlock(block: DepartureBlock | null | undefined, caseId: string): DepartureBlock | null {
  return block && block.sourceCaseId === caseId ? block : null;
}

/**
 * Whether the sign-in of the person is refused on `today` by their departure (QĐ-100q, S-11): they have left, or the block of the
 * handover is in force (the day after the last working day, or the day it was recorded for a departure blocked now). The IT Admin
 * does not wait for the state `LEFT` once this holds.
 */
export function isBlocked(
  facts: { state: OffboardingState },
  block: DepartureBlock | null,
  today: BusinessDate,
): boolean {
  return facts.state === 'LEFT' || (facts.state === 'HANDING_OVER' && block !== null && block.blockedFrom <= today);
}

/** IT may remove company access on the last working day, before the login block takes effect. */
export function mayTakeRightsAway(
  facts: { state: OffboardingState; accessBlockMode: AccessBlockMode; lastWorkingDay: BusinessDate | null },
  block: DepartureBlock | null,
  today: BusinessDate,
): boolean {
  return (
    isBlocked(facts, block, today) ||
    (facts.state === 'HANDING_OVER' &&
      facts.accessBlockMode === 'WITH_LAST_DAY' &&
      facts.lastWorkingDay !== null &&
      today >= facts.lastWorkingDay)
  );
}

/**
 * The first day the departure refuses the person, or null when it does not. A departed person is refused from the day they left
 * or from the block, whichever was first. A cancelled case refuses nobody: the block it left in force belongs to the account (it is lifted
 * with an unlock), not to the case.
 */
export function accessBlockedFrom(
  facts: { state: OffboardingState; leftOn: BusinessDate | null },
  block: DepartureBlock | null,
): BusinessDate | null {
  return firstDayRefused(facts, block);
}

/** Whether the lock of the account may be written (`US-03-04` AC-20, `QĐ-77i`): the person is blocked and it was not written yet. */
export function accountLockRefusal(facts: { blocked: boolean; locked: boolean }): OffboardingRefusal | null {
  if (!facts.blocked) return { code: 'CASE_NOT_BLOCKED' };

  return facts.locked ? { code: 'ALREADY_RECORDED' } : null;
}

/** The source a departure gives to the revocations it asks for (and takes back when it is cancelled): the mode of the case names it. */
export function departureRevocationSource(mode: AccessBlockMode): 'DEPARTURE' | 'ABRUPT_DEPARTURE' {
  return mode === 'BLOCK_NOW' ? 'ABRUPT_DEPARTURE' : 'DEPARTURE';
}

/** What a revocation of the rights is taken from: the seats the person holds, and which of them can be taken away by a task. */
export interface RightFacts {
  assignmentId: string;
  subscriptionId: string | null;
  /** K1, K2 and K5 have a revocation; K3 and K4 do not (yet). */
  revocable: boolean;
  provisioningType: string;
  validUntil: BusinessDate | null;
  openInRenewalChain: string | null;
}

export interface RevocationFacts {
  /** The person is blocked on the day of the act ({@link isBlocked}). */
  blocked: boolean;
  closed: boolean;
  /** The seats the caller named; undefined means every revocable seat held by the person. */
  named: readonly string[] | undefined;
  rights: readonly RightFacts[];
  lockRecorded: boolean;
  lockGiven: boolean;
}

/** The first right named that is not there or has no revocation (K3, K4), in the order named; null when all can be taken. */
export function namedRightsRefusal(named: readonly string[], rights: readonly RightFacts[]): OffboardingRefusal | null {
  const byId = new Map(rights.map((right) => [right.assignmentId, right]));
  for (const id of named) {
    const right = byId.get(id);
    if (!right) return { code: 'ASSIGNMENT_NOT_AVAILABLE', details: { assignmentId: id } };
    if (right.validUntil !== null && right.openInRenewalChain === null) {
      return { code: 'ASSIGNMENT_NOT_AVAILABLE', details: { assignmentId: id } };
    }
    if (!right.revocable)
      return {
        code: 'REVOCATION_NOT_SUPPORTED',
        details: { assignmentId: id, provisioningType: right.provisioningType },
      };
  }

  return null;
}

/** The rights a command selects, sorted by (subscriptionId, assignmentId), and the refusal when it cannot. */
export function revocationSelection(facts: RevocationFacts): {
  refusal: OffboardingRefusal | null;
  selected: string[];
} {
  const none = (refusal: OffboardingRefusal) => ({ refusal, selected: [] as string[] });
  if (!facts.blocked) return none({ code: 'CASE_NOT_BLOCKED' });
  if (facts.closed) return none({ code: 'CASE_CLOSED' });

  const byId = new Map(facts.rights.map((right) => [right.assignmentId, right]));
  let selected: string[];
  if (facts.named === undefined) {
    selected = facts.rights
      .filter((right) => right.revocable && right.validUntil === null)
      .map((right) => right.assignmentId);
  } else {
    const named = namedRightsRefusal(facts.named, facts.rights);
    if (named) return none(named);
    selected = [
      ...new Set(
        facts.named.map((id) => {
          const right = byId.get(id);
          return right?.validUntil === null ? id : (right?.openInRenewalChain ?? id);
        }),
      ),
    ];
  }
  if (selected.length === 0) return none({ code: 'NOTHING_TO_REVOKE' });
  if (!facts.lockRecorded && !facts.lockGiven) return none({ code: 'ACCOUNT_LOCK_NOT_RECORDED' });
  if (facts.lockRecorded && facts.lockGiven) return none({ code: 'ALREADY_RECORDED' });

  selected.sort((a, b) => compareSeatLockOrder(byId.get(a) as RightFacts, byId.get(b) as RightFacts));

  return { refusal: null, selected };
}

export interface BlockerFacts {
  state: OffboardingState;
  closed: boolean;
  lockRecorded: boolean;
  /** Item (1b) of `BM-08`, the lock of the mailbox for good, is written (`B-1`). */
  mailboxLocked: boolean;
  /** The personal seats of the person that have no task of revocation completed (`QĐ-110c`): those nobody opened a task for included. */
  openRights: number;
}

/**
 * What still keeps a departure from closing, by code with how many (`QĐ-110e`, `B-1`); empty when the system may close it. A person who has left
 * waits for the lock of the company account (1a), the lock of the mailbox for good (1b) and a completed task of revocation for each personal seat
 * they hold. Nothing else keeps it: the responsibilities that are not handed over (workspaces, subscriptions, roles) are warnings, never a blocker
 * (`QĐ-110j`), and a K1 seat whose access runs on to the end of the paid period has its task completed.
 */
export function blockersOf(facts: BlockerFacts): Record<string, number> {
  if (facts.state !== 'LEFT' || facts.closed) return {};
  const blockers: Record<string, number> = {};
  if (!facts.lockRecorded) blockers.ACCOUNT_LOCK_NOT_RECORDED = 1;
  if (!facts.mailboxLocked) blockers.MAILBOX_LOCK_NOT_RECORDED = 1;
  if (facts.openRights > 0) blockers.PERSONAL_RIGHTS_OPEN = facts.openRights;

  return blockers;
}

export type StepState = 'PENDING' | 'IN_PROGRESS' | 'DONE';

export interface Checklist {
  dataHandover: { state: StepState; pendingDuties: number };
  accountLock: { state: StepState; urgent: boolean };
  revokeAccess: { state: StepState; heldRights: number; withoutTask: number; accessRunsOn: number };
  seatsReleased: { state: StepState; opened: number; released: number };
}

export interface ChecklistFacts {
  blockNow: boolean;
  lockRecorded: boolean;
  heldRights: number;
  withoutTask: number;
  accessRunsOn: number;
  /** The seats this case asked to have revoked, and how many of them the person no longer holds. */
  opened: number;
  released: number;
}

/**
 * The four steps of the checklist `BM-08` in the order they are done (`US-03-04` AC-20): the handover of the data of each tool (always
 * done: no confirmation of a handover is asked any more, `QĐ-110g`, and the clients still wait on four steps), the
 * lock of the company account (urgent when the departure is blocked now, and it comes before or with the first revocation), the removal
 * of the rights (a K1 whose access runs on to the end of the paid period is not done), and the seats given back, which is written only
 * for a seat whose task completed (`QĐ-62i`).
 */
export function checklistOf(facts: ChecklistFacts): Checklist {
  const revoked = facts.heldRights - facts.withoutTask;
  const revoking: StepState =
    facts.heldRights === 0 ? 'DONE' : revoked > 0 || facts.accessRunsOn > 0 ? 'IN_PROGRESS' : 'PENDING';

  return {
    dataHandover: { state: 'DONE', pendingDuties: 0 },
    accountLock: { state: facts.lockRecorded ? 'DONE' : 'PENDING', urgent: facts.blockNow && !facts.lockRecorded },
    revokeAccess: {
      state: revoking,
      heldRights: facts.heldRights,
      withoutTask: facts.withoutTask,
      accessRunsOn: facts.accessRunsOn,
    },
    seatsReleased: {
      state: facts.heldRights === 0 ? 'DONE' : facts.released > 0 ? 'IN_PROGRESS' : 'PENDING',
      opened: facts.opened,
      released: facts.released,
    },
  };
}

/** Whether the case is in a handover that has passed its last working day (`US-03-04` AC-10): still working, listed for the IT Admin. */
export function isPastLastDay(state: OffboardingState, lastWorkingDay: BusinessDate, today: BusinessDate): boolean {
  return state === 'HANDING_OVER' && lastWorkingDay < today;
}

/**
 * What the person is now, read before the locks: refused at once when unknown, gone, already handing over or given no last working
 * day, in that order (the first that holds is the answer). A person on long leave is judged later, by the policy of the record.
 */
export function subjectRefusal(
  seen: { status: string; workState: string } | null,
  lastWorkingDay: BusinessDate | undefined,
): 'EMPLOYEE_NOT_FOUND' | 'EMPLOYEE_LEFT' | 'ALREADY_HANDING_OVER' | 'LAST_WORKING_DAY_REQUIRED' | null {
  if (!seen) return 'EMPLOYEE_NOT_FOUND';
  if (seen.status === 'TERMINATED' || seen.workState === 'LEFT') return 'EMPLOYEE_LEFT';
  if (seen.workState === 'HANDING_OVER') return 'ALREADY_HANDING_OVER';
  if (lastWorkingDay === undefined) return 'LAST_WORKING_DAY_REQUIRED';

  return null;
}

/** The day the department is left with no head: only when a head hands over to nobody. */
export function departmentWithoutHeadFrom(
  handover: { successorEmployeeId: string | null } | null,
  endsOn: BusinessDate,
): BusinessDate | null {
  return handover && handover.successorEmployeeId === null ? endsOn : null;
}
