import {
  proposalWorkRefusal,
  cycleStateOf,
  isPastYear,
  isReserveOverCeiling,
  judgeDelete,
  judgeOpening,
  planCycleChange,
  versionSubmissionRefusal,
  windowOf,
  reserveShareOf,
  allDepartmentsApprovedOf,
} from './cycle.policy';

describe('reserve after lock (budget-pool O-1)', () => {
  const stored = {
    submissionDeadline: '2026-12-01',
    decisionDeadline: '2026-12-15',
    annualCeilingMinor: 2_000_000_000n,
    sharedPoolReserveMinor: 200_000_000n,
    priorities: null,
  };
  const plan = (update: object, allDepartmentsApproved = false, inReview = false) =>
    planCycleChange('LOCKED', update, stored, '2026-12-05', { allDepartmentsApproved, inReview });
  it('VD-1: changes only the reserve with a reason while one department is not approved', () => {
    expect(plan({ sharedPoolReserveMinor: 150_000_000n, reason: 'Balance after proposals' })).toMatchObject({
      kind: 'CHANGE',
      reserveChanged: true,
    });
  });
  it('VD-3: requires a reason after lock', () => {
    expect(plan({ sharedPoolReserveMinor: 150_000_000n })).toEqual({ kind: 'REASON_REQUIRED' });
  });
  it('VD-4: leaves ceiling, deadlines and priorities locked, including fields supplied unchanged', () => {
    for (const extra of [
      { annualCeilingMinor: 2_100_000_000n },
      { submissionDeadline: stored.submissionDeadline },
      { decisionDeadline: stored.decisionDeadline },
      { priorities: 'focus' },
    ]) {
      expect(plan({ sharedPoolReserveMinor: 150_000_000n, reason: 'x', ...extra })).toEqual({ kind: 'LOCKED' });
    }
  });
  it('VD-F5b: locks approved departments with budgets and keeps empty approval false', () => {
    expect(plan({ sharedPoolReserveMinor: 150_000_000n, reason: 'x' }, true)).toEqual({ kind: 'LOCKED' });
    expect(allDepartmentsApprovedOf([], new Map(), new Set())).toBe(false);
    expect(allDepartmentsApprovedOf(['DES'], new Map(), new Set())).toBe(false);
    expect(allDepartmentsApprovedOf(['DES', 'NO-CC'], new Map([['DES', 'cc']]), new Set(['cc']))).toBe(true);
  });
  it.each([
    [
      'C-44: reserve change while inReview',
      { sharedPoolReserveMinor: 150_000_000n, reason: 'x' },
      false,
      true,
      'RESERVE_LOCKED_BY_REVIEW',
    ],
    [
      'C-44b: unchanged reserve without reason while inReview',
      { sharedPoolReserveMinor: 200_000_000n },
      false,
      true,
      'RESERVE_LOCKED_BY_REVIEW',
    ],
    [
      'C-60 (MUT-22): inReview takes precedence over allDepartmentsApproved',
      { sharedPoolReserveMinor: 150_000_000n, reason: 'x' },
      true,
      true,
      'RESERVE_LOCKED_BY_REVIEW',
    ],
    [
      'mixed fields while inReview stay LOCKED',
      { sharedPoolReserveMinor: 150_000_000n, priorities: 'focus', reason: 'x' },
      false,
      true,
      'LOCKED',
    ],
  ] as const)('%s', (_label, update, allApproved, inReview, kind) => {
    expect(plan(update, allApproved, inReview)).toEqual({ kind });
  });
  it('keeps ceiling-only raise allowed when inReview is true', () => {
    expect(
      planCycleChange(
        'LOCKED',
        { annualCeilingMinor: 2_100_000_000n, reason: 'cover carried over' },
        stored,
        '2026-12-05',
        { allDepartmentsApproved: false, inReview: true, approvedCarriedOverTotalMinor: 1_900_000_000n },
      ),
    ).toMatchObject({ kind: 'CHANGE', ceilingChanged: true });
  });
});

describe('reserve share (budget-pool O-3)', () => {
  it.each([
    [200_000_000n, 'OK'],
    [220_000_000n, 'WARN'],
    [500_000_000n, 'WARN'],
    [520_000_000n, 'OVER_CAP'],
  ] as const)('VD-6: reserve %s on two billion is %s', (reserveMinor, expected) => {
    expect(reserveShareOf({ annualCeilingMinor: 2_000_000_000n, reserveMinor, warnPercent: 10, capPercent: 25 })).toBe(
      expected,
    );
  });
  it('keeps a reserve never entered below either threshold', () => {
    expect(reserveShareOf({ annualCeilingMinor: 0n, reserveMinor: null, warnPercent: 10, capPercent: 25 })).toBe('OK');
  });
});

describe('the budget cycle policy (QĐ-111z)', () => {
  it('writes only the current year and the years to come (B7)', () => {
    expect(isPastYear(2025, 2026)).toBe(true);
    expect(isPastYear(2026, 2026)).toBe(false);
    expect(isPastYear(2027, 2026)).toBe(false);
  });
});

const STORED = {
  submissionDeadline: '2026-12-01',
  decisionDeadline: '2026-12-15',
  annualCeilingMinor: 1000n,
  sharedPoolReserveMinor: 100n as bigint | null,
  priorities: null as string | null,
};
const OPENED = new Date('2026-11-01T00:00:00Z');

describe('the state of a cycle (QĐ-111z, BG-1)', () => {
  it('is a draft until Finance opens it, whatever the day', () => {
    expect(cycleStateOf({ openedAt: null, submissionDeadline: '2026-12-01' }, '2026-11-15')).toBe('DRAFT');
    expect(cycleStateOf({ openedAt: null, submissionDeadline: '2026-12-01' }, '2027-03-01')).toBe('DRAFT');
  });

  it('is open through the day of the submission deadline and locked from the day after it', () => {
    const cycle = { openedAt: OPENED, submissionDeadline: '2026-12-01' };

    expect(cycleStateOf(cycle, '2026-11-15')).toBe('OPEN');
    expect(cycleStateOf(cycle, '2026-12-01')).toBe('OPEN');
    expect(cycleStateOf(cycle, '2026-12-02')).toBe('LOCKED');
  });
});

describe('what a change of a cycle may be, by its state (QĐ-111z, R-14, US-06-15 AC-21)', () => {
  const change = (state: 'DRAFT' | 'OPEN' | 'LOCKED', update: object, today = '2026-11-15') =>
    planCycleChange(state, update, STORED, today, { allDepartmentsApproved: true, inReview: false });

  it('budget-pool O-1: refuses every change of a locked cycle after all departments are approved', () => {
    expect(change('LOCKED', { submissionDeadline: '2026-12-20', reason: 'late' })).toEqual({ kind: 'LOCKED' });
    expect(change('LOCKED', { annualCeilingMinor: 1n, reason: 'x' })).toEqual({ kind: 'LOCKED' });
    expect(change('LOCKED', { sharedPoolReserveMinor: 1n, reason: 'x' })).toEqual({ kind: 'LOCKED' });
    expect(change('LOCKED', {})).toEqual({ kind: 'LOCKED' });
  });

  it('VD-17d (MUT-15, MUT-24): allows ceiling-only raise past LOCKED up to approvedCarriedOver + reserve, refuses above or mixed fields', () => {
    const lockedCtx = { allDepartmentsApproved: true, inReview: false, approvedCarriedOverTotalMinor: 950n };
    // STORED: annualCeilingMinor = 1000n, sharedPoolReserveMinor = 100n -> required floor = 1050n > 1000n
    expect(
      planCycleChange(
        'LOCKED',
        { annualCeilingMinor: 1050n, reason: 'cover carried over' },
        STORED,
        '2026-12-05',
        lockedCtx,
      ),
    ).toMatchObject({
      kind: 'CHANGE',
      ceilingChanged: true,
      reserveChanged: false,
      submissionMoved: false,
    });
    // Missing reason -> REASON_REQUIRED
    expect(planCycleChange('LOCKED', { annualCeilingMinor: 1050n }, STORED, '2026-12-05', lockedCtx)).toEqual({
      kind: 'REASON_REQUIRED',
    });
    // MUT-15: above 1050n -> LOCKED
    expect(
      planCycleChange('LOCKED', { annualCeilingMinor: 1060n, reason: 'too high' }, STORED, '2026-12-05', lockedCtx),
    ).toEqual({
      kind: 'LOCKED',
    });
    // MUT-24: ceiling + submissionDeadline -> LOCKED
    expect(
      planCycleChange(
        'LOCKED',
        { annualCeilingMinor: 1050n, submissionDeadline: '2026-12-20', reason: 'mixed' },
        STORED,
        '2026-12-05',
        lockedCtx,
      ),
    ).toEqual({ kind: 'LOCKED' });
  });

  it('lets a draft change anything with no reason, a deadline in the past included', () => {
    const plan = change('DRAFT', {
      submissionDeadline: '2026-11-01',
      decisionDeadline: '2026-11-20',
      annualCeilingMinor: 2000n,
      sharedPoolReserveMinor: 0n,
      priorities: 'focus',
    });

    expect(plan).toMatchObject({
      kind: 'CHANGE',
      submission: '2026-11-01',
      decision: '2026-11-20',
      ceilingChanged: true,
      reserveChanged: true,
      submissionMoved: true,
    });
  });

  it('refuses deadlines out of order in any state that can change', () => {
    expect(change('DRAFT', { decisionDeadline: '2026-11-30' })).toEqual({ kind: 'DEADLINES_INVALID' });
    expect(change('OPEN', { submissionDeadline: '2026-12-20', reason: 'late' })).toEqual({ kind: 'DEADLINES_INVALID' });
  });

  it('asks an open cycle for a reason when the submission deadline moves, the annual ceiling changes or the reserve changes', () => {
    expect(change('OPEN', { submissionDeadline: '2026-12-05', decisionDeadline: '2026-12-20' })).toEqual({
      kind: 'REASON_REQUIRED',
    });
    expect(change('OPEN', { annualCeilingMinor: 900n })).toEqual({ kind: 'REASON_REQUIRED' });
    expect(change('OPEN', { sharedPoolReserveMinor: 50n })).toEqual({ kind: 'REASON_REQUIRED' });
    expect(change('OPEN', { annualCeilingMinor: 900n, reason: 'cut by the board' })).toMatchObject({
      kind: 'CHANGE',
      ceilingChanged: true,
      reserveChanged: false,
      submissionMoved: false,
    });
  });

  it('lets an open cycle move the submission deadline to today or later, with a reason, and not to a day that has passed', () => {
    expect(change('OPEN', { submissionDeadline: '2026-11-15', reason: 'brought forward' })).toMatchObject({
      kind: 'CHANGE',
      submissionMoved: true,
    });
    expect(change('OPEN', { submissionDeadline: '2026-11-14', reason: 'too late' })).toEqual({
      kind: 'DEADLINE_IN_PAST',
    });
  });

  it('lets an open cycle change the decision deadline and the priorities without a reason', () => {
    expect(change('OPEN', { decisionDeadline: '2026-12-31', priorities: 'security first' })).toMatchObject({
      kind: 'CHANGE',
      submissionMoved: false,
      ceilingChanged: false,
    });
  });

  it('answers a change that changes nothing as nothing, so no write and no record follow', () => {
    expect(change('OPEN', {})).toEqual({ kind: 'NOTHING' });
    expect(
      change('DRAFT', { submissionDeadline: '2026-12-01', annualCeilingMinor: 1000n, sharedPoolReserveMinor: 100n }),
    ).toEqual({ kind: 'NOTHING' });
  });

  it('counts a reserve never entered as a change when a figure, zero included, is given', () => {
    const plan = planCycleChange(
      'DRAFT',
      { sharedPoolReserveMinor: 0n },
      { ...STORED, sharedPoolReserveMinor: null },
      '2026-11-15',
      { allDepartmentsApproved: true, inReview: false },
    );

    expect(plan).toMatchObject({ kind: 'CHANGE', reserveChanged: true });
  });
});

describe('opening and deleting a cycle (QĐ-111z)', () => {
  it('opens a draft whose submission deadline is today or later', () => {
    expect(judgeOpening('DRAFT', '2026-11-15', '2026-11-15')).toEqual({ kind: 'OK' });
  });

  it('refuses a draft whose submission deadline has passed: it is edited first', () => {
    expect(judgeOpening('DRAFT', '2026-11-14', '2026-11-15')).toEqual({ kind: 'DEADLINE_PASSED' });
  });

  it('refuses a cycle that is open already, and one that is locked: there is no reopening', () => {
    expect(judgeOpening('OPEN', '2026-12-01', '2026-11-15')).toEqual({ kind: 'ALREADY_OPEN' });
    expect(judgeOpening('LOCKED', '2026-11-01', '2026-11-15')).toEqual({ kind: 'LOCKED' });
  });

  it('deletes only a draft', () => {
    expect(judgeDelete('DRAFT')).toEqual({ kind: 'OK' });
    expect(judgeDelete('OPEN')).toEqual({ kind: 'NOT_DRAFT' });
    expect(judgeDelete('LOCKED')).toEqual({ kind: 'NOT_DRAFT' });
  });
});

describe('windowOf (the window a department may be made in, QĐ-111ba, R-16)', () => {
  const next = (opened: boolean, firstVersionSent: boolean) => ({
    nextYear: 2027,
    nextCycle: { opened, firstVersionSent },
    anyCycle: true,
  });

  it('opens on 1 January of next year from the opening of that cycle until its first version is sent', () => {
    expect(windowOf(next(true, false))).toEqual({ kind: 'OPEN', effectiveFrom: '2027-01-01' });
  });

  it('is closed while that cycle is still a draft, and once its first version was sent', () => {
    expect(windowOf(next(false, false))).toEqual({ kind: 'CLOSED' });
    expect(windowOf(next(true, true))).toEqual({ kind: 'CLOSED' });
  });

  it('is not opened by the cycle of this year: no department is made in the middle of a year', () => {
    expect(windowOf({ nextYear: 2027, nextCycle: null, anyCycle: true })).toEqual({ kind: 'CLOSED' });
  });

  it('leaves an organization with no cycle at all to the installation', () => {
    expect(windowOf({ nextYear: 2027, nextCycle: null, anyCycle: false })).toEqual({ kind: 'NO_CYCLE_YET' });
  });
});

describe('proposalWorkRefusal (BM-10 is sent, sent again, taken back or given back only while the cycle is open, QĐ-111z, QĐ-111ab)', () => {
  const open = { openedAt: new Date('2026-10-01T00:00:00Z'), submissionDeadline: '2026-12-15' };

  it('allows the work through the day of the submission deadline', () => {
    expect(proposalWorkRefusal(open, '2026-10-01')).toBeNull();
    expect(proposalWorkRefusal(open, '2026-12-15')).toBeNull();
  });

  it('refuses it from the day after the deadline: the cycle is locked for good', () => {
    expect(proposalWorkRefusal(open, '2026-12-16')).toBe('LOCKED');
  });

  it('refuses it while the cycle is a draft, or when the year has none', () => {
    expect(proposalWorkRefusal({ ...open, openedAt: null }, '2026-10-01')).toBe('NOT_OPEN');
    expect(proposalWorkRefusal(null, '2026-10-01')).toBe('NOT_OPEN');
  });
});

describe('isReserveOverCeiling and planCycleChange reserve cap', () => {
  const change = (state: 'DRAFT' | 'OPEN' | 'LOCKED', update: object, today = '2026-11-15') =>
    planCycleChange(state, update, STORED, today, { allDepartmentsApproved: true, inReview: false });

  it('refuses when shared-pool reserve exceeds annual ceiling, and allows when equal', () => {
    expect(isReserveOverCeiling(1000n, 1001n)).toBe(true);
    expect(isReserveOverCeiling(1000n, 1000n)).toBe(false);
    expect(isReserveOverCeiling(1000n, null)).toBe(false);
  });

  it('returns RESERVE_OVER_CEILING in DRAFT and OPEN when resulting reserve exceeds ceiling', () => {
    expect(change('DRAFT', { sharedPoolReserveMinor: 1001n })).toEqual({ kind: 'RESERVE_OVER_CEILING' });
    expect(change('DRAFT', { annualCeilingMinor: 99n })).toEqual({ kind: 'RESERVE_OVER_CEILING' });
    expect(change('OPEN', { sharedPoolReserveMinor: 1001n, reason: 'Higher buffer' })).toEqual({
      kind: 'RESERVE_OVER_CEILING',
    });
    expect(change('OPEN', { annualCeilingMinor: 99n, reason: 'Lower cap' })).toEqual({
      kind: 'RESERVE_OVER_CEILING',
    });
    expect(change('OPEN', { sharedPoolReserveMinor: 1000n, reason: 'Full buffer' })).toMatchObject({
      kind: 'CHANGE',
      reserveChanged: true,
    });
    expect(change('OPEN', { annualCeilingMinor: 100n, reason: 'Match reserve' })).toMatchObject({
      kind: 'CHANGE',
      ceilingChanged: true,
    });
  });
});

describe('versionSubmissionRefusal (version sent only after cycle is LOCKED)', () => {
  const open = { openedAt: new Date('2026-10-01T00:00:00Z'), submissionDeadline: '2026-12-15' };

  it('returns NOT_OPEN when cycle is missing or a draft', () => {
    expect(versionSubmissionRefusal(null, '2026-12-16')).toBe('NOT_OPEN');
    expect(versionSubmissionRefusal({ ...open, openedAt: null }, '2026-12-16')).toBe('NOT_OPEN');
  });

  it('returns NOT_LOCKED through the day of the submission deadline', () => {
    expect(versionSubmissionRefusal(open, '2026-10-01')).toBe('NOT_LOCKED');
    expect(versionSubmissionRefusal(open, '2026-12-15')).toBe('NOT_LOCKED');
  });

  it('allows submission from the day after the submission deadline', () => {
    expect(versionSubmissionRefusal(open, '2026-12-16')).toBeNull();
  });
});
