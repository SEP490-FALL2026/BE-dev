import {
  cancelRefusal,
  headSuccessorLabel,
  newTransferRefusal,
  placementHeld,
  previousSuccessorChoice,
  rescheduleRefusal,
  retiredDestinationRefusal,
  subjectRefusal,
  successorRefusal,
  type NewTransferFacts,
  type PendingTransferFacts,
} from './transfer.policy';
import type { SuccessorFacts } from '../personnel-successor.policy';

const NOTE = 'Quyết định điều chuyển số QD-12/2026 của HR';
const NO_SUCCESSOR: SuccessorFacts = { required: false, chosen: undefined, candidate: null };

const facts = (patch: Partial<NewTransferFacts> = {}): NewTransferFacts => ({
  namedAsSuccessor: null,
  today: '2026-10-15',
  effectiveOn: '2026-11-01',
  employee: { status: 'ACTIVE', workState: 'WORKING' },
  current: { departmentId: 'dep-des', validFrom: '2026-01-01' },
  target: { departmentId: 'dep-fin' },
  destinationDepartment: { active: true, effectiveFrom: '2026-01-01' },
  groundsNote: NOTE,
  pending: null,
  unclosed: null,
  successor: NO_SUCCESSOR,
  ...patch,
});

const code = (patch: Partial<NewTransferFacts>) => newTransferRefusal(facts(patch))?.code;

describe('whether a transfer may be recorded (US-03-01)', () => {
  it('lets a whole transfer through', () => {
    expect(newTransferRefusal(facts())).toBeNull();
  });

  it.each([
    [
      'the person has left (AC-15)',
      { employee: { status: 'TERMINATED' as const, workState: 'LEFT' as const } },
      'EMPLOYEE_LEFT',
    ],
    ['the department does not change', { target: { departmentId: 'dep-des' } }, 'NO_CHANGE'],
    ['the effective day was yesterday (AC-16)', { effectiveOn: '2026-10-14' }, 'EFFECTIVE_DATE_IN_PAST'],
    [
      'the day is the first day of the current placement',
      { effectiveOn: '2026-01-01', today: '2026-01-01' },
      'EFFECTIVE_DATE_NOT_AFTER_CURRENT_PERIOD',
    ],
    ['the destination does not exist', { destinationDepartment: null }, 'DEPARTMENT_NOT_FOUND'],
    [
      'the destination takes effect after the day (a department made for next year)',
      { destinationDepartment: { active: true, effectiveFrom: '2027-01-01' } },
      'DEPARTMENT_NOT_YET_EFFECTIVE',
    ],
    [
      'the destination is retired',
      { destinationDepartment: { active: false, effectiveFrom: '2026-01-01' } },
      'DEPARTMENT_INACTIVE',
    ],
    ['the grounds are empty (AC-18)', { groundsNote: undefined }, 'GROUNDS_REQUIRED'],
    ['the grounds are a notice', { groundsNote: 'BM09-2026-000001' }, 'GROUNDS_IS_NOTICE'],
    ['the grounds are over 500 characters', { groundsNote: 'a'.repeat(501) }, 'GROUNDS_TOO_LONG'],
    ['another transfer waits (AC-21)', { pending: { id: 't-1', effectiveOn: '2026-12-01' } }, 'PENDING_EVENT_EXISTS'],
    ['another transfer names the person to follow its head', { namedAsSuccessor: 't-2' }, 'PENDING_EVENT_EXISTS'],
    [
      'the transfer before took effect and is not closed (AC-28, QĐ-110r)',
      { unclosed: { id: 't-0', effectiveOn: '2026-10-05' } },
      'PENDING_EVENT_EXISTS',
    ],
    [
      'the person is handing over to leave',
      { employee: { status: 'ACTIVE' as const, workState: 'HANDING_OVER' as const } },
      'PENDING_EVENT_EXISTS',
    ],
  ])('refuses when %s', (_name, patch, expected) => {
    expect(code(patch)).toBe(expected);
  });

  it('says that the transfer before is still settling, with the day it took effect, and not that another one waits', () => {
    expect(newTransferRefusal(facts({ unclosed: { id: 't-0', effectiveOn: '2026-10-05' } }))).toEqual({
      code: 'PENDING_EVENT_EXISTS',
      details: { kind: 'TRANSFER_SETTLING', effectiveOn: '2026-10-05', eventId: 't-0' },
    });
    expect(newTransferRefusal(facts({ pending: { id: 't-1', effectiveOn: '2026-12-01' } }))?.details).toEqual({
      kind: 'TRANSFER',
      effectiveOn: '2026-12-01',
      eventId: 't-1',
    });
    expect(newTransferRefusal(facts({ namedAsSuccessor: 't-2' }))?.details).toEqual({
      kind: 'HEAD_HANDOVER',
      eventId: 't-2',
    });
    // The case of the departure is not read by the transfer: nothing to name.
    expect(newTransferRefusal(facts({ employee: { status: 'ACTIVE', workState: 'HANDING_OVER' } }))?.details).toEqual({
      kind: 'OFFBOARDING',
    });
  });

  it('records a transfer into a department that has no Cost Center like any other (QĐ-87d(3), F44)', () => {
    // The destination is judged by whether it exists and takes people; the policy is not told of a Cost Center at all.
    expect(Object.keys(facts().destinationDepartment ?? {})).toEqual(['active', 'effectiveFrom']);
    expect(
      newTransferRefusal(facts({ destinationDepartment: { active: true, effectiveFrom: '2026-01-01' } })),
    ).toBeNull();
  });

  it('allows today, and a person on a long leave', () => {
    expect(code({ effectiveOn: '2026-10-15' })).toBeUndefined();
    expect(code({ employee: { status: 'ACTIVE', workState: 'ON_LONG_LEAVE' } })).toBeUndefined();
  });

  it('changes the department only (QĐ-87e): a job title is not a fact of a transfer, and a department that stays is no transfer', () => {
    expect('jobTitleId' in facts().target).toBe(false);
    expect(code({ target: { departmentId: 'dep-des' }, destinationDepartment: null })).toBe('NO_CHANGE');
  });

  it('says the same as the policy does when the database finds the destination retired', () => {
    expect(retiredDestinationRefusal()).toEqual(
      newTransferRefusal(facts({ destinationDepartment: { active: false, effectiveFrom: '2026-01-01' } })),
    );
  });
});

describe('who follows the head of the department a person leaves (US-03-01 AC-8, QĐ-66a)', () => {
  const required = (patch: Partial<SuccessorFacts>): SuccessorFacts => ({ ...NO_SUCCESSOR, required: true, ...patch });
  const member = {
    isTransferee: false,
    memberOfOldDepartmentOnDay: true,
    stillWorking: true,
    holdsSuperAdmin: false,
    holdsManager: true,
    holdsSpendingApprover: false,
    hasPendingTransfer: false,
  };

  it('asks nothing when the person is not the head', () => {
    expect(successorRefusal(NO_SUCCESSOR)).toBeNull();
  });

  // QĐ-110h: a head who is moved always names who follows; "nobody" is refused like a departure does (`successorRequiredRefusal`).
  it('asks for an employee to follow, and refuses both nothing said and "nobody follows"', () => {
    expect(successorRefusal(required({}))).toEqual({ code: 'SUCCESSOR_REQUIRED' });
    expect(successorRefusal(required({ chosen: { kind: 'NONE' } }))).toEqual({ code: 'SUCCESSOR_REQUIRED' });
  });

  it('refuses a head who moves with nobody to follow when the transfer is recorded and when its day is moved', () => {
    const successor = required({ chosen: { kind: 'NONE' } });

    expect(newTransferRefusal(facts({ successor }))?.code).toBe('SUCCESSOR_REQUIRED');
    expect(
      rescheduleRefusal({
        status: 'PENDING',
        effectiveOn: '2026-12-01',
        today: '2026-10-15',
        periodStart: '2026-01-01',
        reason: 'Later',
        groundsNote: NOTE,
        newEffectiveOn: '2026-12-15',
        successor,
        destinationEffectiveFrom: null,
      })?.code,
    ).toBe('SUCCESSOR_REQUIRED');
  });

  it('judges a person chosen by the shared policy of the successor (every refusal of it is in personnel-successor.policy.spec)', () => {
    const chosen = { kind: 'EMPLOYEE', employeeId: 'e' } as const;

    expect(successorRefusal(required({ chosen, candidate: { ...member, holdsManager: false } }))).toEqual({
      code: 'SUCCESSOR_NOT_A_MEMBER_ON_DATE',
      details: { reason: 'MANAGER_ROLE_REQUIRED' },
    });
    expect(successorRefusal(required({ chosen, candidate: null }))?.code).toBe('SUCCESSOR_NOT_A_MEMBER_ON_DATE');
    expect(successorRefusal(required({ chosen, candidate: member }))).toBeNull();
  });
});

describe('moving or cancelling a transfer that has not taken effect (US-03-01 AC-19, AC-20)', () => {
  const pending = (patch: Partial<PendingTransferFacts> = {}): PendingTransferFacts => ({
    status: 'PENDING',
    effectiveOn: '2026-12-01',
    today: '2026-11-20',
    periodStart: '2026-01-01',
    reason: 'The department asked for later',
    groundsNote: NOTE,
    ...patch,
  });
  const move = (
    patch: Partial<PendingTransferFacts> = {},
    newEffectiveOn = '2026-12-15',
    destinationEffectiveFrom: string | null = null,
  ) =>
    rescheduleRefusal({ ...pending(patch), newEffectiveOn, successor: NO_SUCCESSOR, destinationEffectiveFrom })?.code;

  it('turns away a move to a day before the destination takes effect, and accepts the day it does (QĐ-104e(3))', () => {
    expect(move({}, '2026-12-15', '2027-01-01')).toBe('DEPARTMENT_NOT_YET_EFFECTIVE');
    expect(move({}, '2027-01-01', '2027-01-01')).toBeUndefined();
    expect(move({}, '2026-12-15', null)).toBeUndefined();
  });

  it('moves a waiting transfer to a later day, with a reason and a basis', () => {
    expect(move()).toBeUndefined();
  });

  it.each([
    ['has taken effect', { status: 'EFFECTIVE' as const }, 'ALREADY_EFFECTIVE'],
    ['has its day today or before (the placement began)', { effectiveOn: '2026-11-20' }, 'ALREADY_EFFECTIVE'],
    ['was cancelled', { status: 'CANCELLED' as const }, 'ALREADY_CANCELLED'],
    ['has no reason', { reason: '  ' }, 'REASON_REQUIRED'],
    ['has no basis', { groundsNote: undefined }, 'GROUNDS_REQUIRED'],
  ])('refuses a move of a transfer that %s', (_name, patch, expected) => {
    expect(move(patch)).toBe(expected);
  });

  it('refuses the same day, a day in the past and a day not after the placement the person has', () => {
    expect(move({}, '2026-12-01')).toBe('NO_CHANGE');
    expect(move({}, '2026-11-01')).toBe('EFFECTIVE_DATE_IN_PAST');
    expect(move({ periodStart: '2026-12-20' }, '2026-12-15')).toBe('EFFECTIVE_DATE_NOT_AFTER_CURRENT_PERIOD');
  });

  it('judges the successor again on the new day', () => {
    const successor: SuccessorFacts = {
      required: true,
      chosen: { kind: 'EMPLOYEE', employeeId: 'h5' },
      candidate: {
        isTransferee: false,
        memberOfOldDepartmentOnDay: false,
        stillWorking: true,
        holdsSuperAdmin: false,
        holdsManager: true,
        holdsSpendingApprover: false,
        hasPendingTransfer: false,
      },
    };
    expect(
      rescheduleRefusal({ ...pending(), newEffectiveOn: '2026-12-15', successor, destinationEffectiveFrom: null })
        ?.code,
    ).toBe('SUCCESSOR_NOT_A_MEMBER_ON_DATE');
  });

  it('cancels a waiting transfer, and says the same things about the day, the reason and the basis', () => {
    expect(cancelRefusal(pending())).toBeNull();
    expect(cancelRefusal(pending({ status: 'CANCELLED' }))?.code).toBe('ALREADY_CANCELLED');
    expect(cancelRefusal(pending({ effectiveOn: '2026-11-19' }))?.code).toBe('ALREADY_EFFECTIVE');
    expect(cancelRefusal(pending({ reason: '' }))?.code).toBe('REASON_REQUIRED');
    expect(cancelRefusal(pending({ groundsNote: ' ' }))?.code).toBe('GROUNDS_REQUIRED');
  });
});

describe('what a change of department needs before and after the locks', () => {
  it.each([
    ['nobody', null, 'EMPLOYEE_NOT_FOUND'],
    ['a person who is terminated', { status: 'TERMINATED' }, 'EMPLOYEE_LEFT'],
    ['a person who works', { status: 'ACTIVE' }, null],
  ])('refuses %s at once (subjectRefusal)', (_label, seen, code) => {
    expect(subjectRefusal(seen)).toBe(code);
  });

  it.each([
    ['the placement is gone', null, 'p-1', false],
    ['another placement is in force', { placementId: 'p-2' }, 'p-1', false],
    ['the same placement is in force', { placementId: 'p-1' }, 'p-1', true],
  ])('knows the placement is still the one seen when %s (placementHeld)', (_label, current, seenId, held) => {
    expect(placementHeld(current, seenId)).toBe(held);
  });

  it('names the successor of a head handover, NONE when nobody takes over, and nothing when the person did not head', () => {
    expect(headSuccessorLabel({ successorEmployeeId: 'e-2' })).toBe('e-2');
    expect(headSuccessorLabel({ successorEmployeeId: null })).toBe('NONE');
    expect(headSuccessorLabel(null)).toBeNull();
  });
});

describe('who follows the head when the day of a handover is moved (US-03-01 AC-19, US-03-04 AC-22)', () => {
  it('keeps the choice of who follows the head when the move names nobody: the person chosen, or nobody', () => {
    expect(previousSuccessorChoice({ successorEmployeeId: 'e-2' })).toEqual({ kind: 'EMPLOYEE', employeeId: 'e-2' });
    expect(previousSuccessorChoice({ successorEmployeeId: null })).toEqual({ kind: 'NONE' });
  });

  it('has no choice to keep when the person did not head the department', () => {
    expect(previousSuccessorChoice(null)).toBeUndefined();
  });
});
