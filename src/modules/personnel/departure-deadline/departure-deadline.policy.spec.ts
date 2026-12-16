import { isRevocationOverdue, overdueNoticeOwed, revocationDueOn } from './departure-deadline.policy';

const NONE: ReadonlySet<string> = new Set();

describe('the day the IT Admin has until to take every right away', () => {
  it.each([
    ['VD A-2: weekday last working day returns the day itself', '2026-12-14', '2026-12-14'],
    ['VD A-3: Saturday last working day still returns the calendar day itself', '2026-12-19', '2026-12-19'],
    ['blocked now on a Thursday: due on that same Thursday', '2026-11-12', '2026-11-12'],
    ['Sunday last working day returns that Sunday', '2026-12-20', '2026-12-20'],
  ])('%s', (_name, lastWorkingDay, expected) => {
    expect(revocationDueOn(lastWorkingDay)).toBe(expected);
  });
});

describe('a departure whose rights are still not taken away past the day', () => {
  const open = { state: 'LEFT', closed: false, dueOn: '2026-12-18', rightsWithoutCompletedTask: 2 } as const;

  it.each([
    ['VD A-4: on the last working day itself (18/12) it is not late', '2026-12-18', false],
    ['VD A-4: after the last working day (21/12) it is late', '2026-12-21', true],
    ['on the very next calendar day (19/12) it is late', '2026-12-19', true],
  ])('%s', (_name, today, late) => {
    expect(isRevocationOverdue(open, today)).toBe(late);
  });

  it.each([
    ['not before the deadline', { ...open, rightsWithoutCompletedTask: 2 }, '2026-12-18', false],
    [
      'not when no right is left without a completed task',
      { ...open, rightsWithoutCompletedTask: 0 },
      '2026-12-21',
      false,
    ],
    [
      'not for a case that has no deadline (closed or cancelled before the rule)',
      { ...open, dueOn: null },
      '2026-12-21',
      false,
    ],
    ['not for a cancelled case', { ...open, state: 'CANCELLED' }, '2026-12-21', false],
    ['not for a closed case', { ...open, closed: true }, '2026-12-21', false],
    ['for a handover under way that the block already reached', { ...open, state: 'HANDING_OVER' }, '2026-12-21', true],
  ] as const)('is late %s', (_name, standing, today, late) => {
    expect(isRevocationOverdue(standing, today)).toBe(late);
  });

  it('is told on a working day only: weekend no, weekday yes, a day off no', () => {
    const owed = (today: string, off: ReadonlySet<string> = NONE) => overdueNoticeOwed(open, today, off);

    expect(owed('2026-12-18')).toBe(false);
    expect(owed('2026-12-19')).toBe(false);
    expect(owed('2026-12-20')).toBe(false);
    expect(owed('2026-12-21')).toBe(true);
    expect(owed('2026-12-21', new Set(['2026-12-21']))).toBe(false);
    expect(owed('2026-12-22', new Set(['2026-12-21']))).toBe(true);
  });
});
