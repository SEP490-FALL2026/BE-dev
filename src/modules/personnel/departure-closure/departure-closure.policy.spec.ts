import type { K1ChecklistFacts } from '../../licensing/public/licensing.types';
import {
  closureDue,
  mailboxLockRefusal,
  mailboxLockedByTask,
  systemMailboxLockDue,
  type MailboxLockFacts,
} from './departure-closure.policy';

const ready: MailboxLockFacts = { closed: false, blocked: true, accountLocked: true, k1RightsOpen: 0 };

describe('the lock of the mailbox for good, item (1b) of BM-08 (QĐ-110e, B-1, P28)', () => {
  it('is allowed for a blocked person whose company account is locked and who holds no K1 without a finished revocation', () => {
    expect(mailboxLockRefusal(ready)).toBeNull();
  });

  it.each([
    ['a closed case', { closed: true }, { code: 'CASE_CLOSED' }],
    ['a person who is not blocked yet', { blocked: false }, { code: 'CASE_NOT_BLOCKED' }],
    ['a case with no lock of the company account (1a)', { accountLocked: false }, { code: 'ACCOUNT_LOCK_FIRST' }],
    [
      'a person who still holds a K1 seat whose revocation is not completed',
      { k1RightsOpen: 2 },
      { code: 'MAILBOX_LOCK_BEFORE_K1', details: { k1RightsOpen: 2 } },
    ],
  ])('is refused for %s', (_name, change, refusal) => {
    expect(mailboxLockRefusal({ ...ready, ...change })).toEqual(refusal);
  });

  it('names the first thing that is wrong, in the order a person puts it right: closed, blocked, (1a), then the K1 seats', () => {
    const everythingWrong = { closed: true, blocked: false, accountLocked: false, k1RightsOpen: 1 };

    expect(mailboxLockRefusal(everythingWrong)).toEqual({ code: 'CASE_CLOSED' });
    expect(mailboxLockRefusal({ ...everythingWrong, closed: false })).toEqual({ code: 'CASE_NOT_BLOCKED' });
    expect(mailboxLockRefusal({ ...everythingWrong, closed: false, blocked: true })).toEqual({
      code: 'ACCOUNT_LOCK_FIRST',
    });
  });
});

const departure = (...doneCodes: K1ChecklistFacts['doneCodes']): K1ChecklistFacts => ({
  variant: 'DEPARTURE',
  doneCodes,
});

describe('the lock of the mailbox the last K1 revocation of a person ticks (QĐ-111az, R-1, P28)', () => {
  it.each<[string, K1ChecklistFacts | null, boolean]>([
    ['the last K1 revocation of a departure, lock ticked', departure('EVIDENCE_RECORDED', 'MAILBOX_LOCKED'), true],
    ['a K1 revocation that is not the last (no lock step, five steps)', departure('EVIDENCE_RECORDED'), false],
    ['a K1 revocation of a person who stays', { variant: 'STILL_EMPLOYED', doneCodes: ['RENEWAL_DISABLED'] }, false],
    ['a revocation of another kind of seat (no checklist)', null, false],
  ])('says %s: %s', (_name, checklist, ticked) => {
    expect(mailboxLockedByTask(checklist)).toBe(ticked);
  });

  it('is due for the system only when it is ticked, (1a) is written, (1b) is not written yet and the person holds no K1 seat without a completed revocation', () => {
    const due = { ticked: true, blocked: true, accountLocked: true, mailboxLocked: false, k1RightsOpen: 0 };

    expect(systemMailboxLockDue(due)).toBe(true);
    expect(systemMailboxLockDue({ ...due, ticked: false })).toBe(false);
    expect(systemMailboxLockDue({ ...due, blocked: false })).toBe(false);
    expect(systemMailboxLockDue({ ...due, accountLocked: false })).toBe(false);
    expect(systemMailboxLockDue({ ...due, mailboxLocked: true })).toBe(false);
    // The task that ticked it was the last one opened, but another K1 seat of the person has no completed revocation: the same case P28 refuses.
    expect(systemMailboxLockDue({ ...due, k1RightsOpen: 1 })).toBe(false);
  });
});

describe('when the system closes a departure (QĐ-110e, B-1)', () => {
  const closable = { state: 'LEFT' as const, closed: false, lockRecorded: true, mailboxLocked: true, openRights: 0 };

  it('closes a person who has left whose company account and mailbox are locked and who holds no seat without a completed revocation', () => {
    expect(closureDue(closable)).toBe(true);
  });

  it.each([
    [
      'the person has not left (a handover under way, even with both locks written)',
      { state: 'HANDING_OVER' as const },
    ],
    ['the case was cancelled', { state: 'CANCELLED' as const }],
    ['the case is closed already', { closed: true }],
    ['the lock of the company account (1a) is not written', { lockRecorded: false }],
    ['the lock of the mailbox for good (1b) is not written', { mailboxLocked: false }],
    ['a seat has no task of revocation completed (a task failed or none was opened)', { openRights: 1 }],
  ])('does not close while %s', (_name, change) => {
    expect(closureDue({ ...closable, ...change })).toBe(false);
  });
});
