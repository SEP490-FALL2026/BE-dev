import {
  approvedAtOf,
  grantDueAt,
  grantDueOn,
  grantStanding,
  grantStartOf,
  isGrantSubject,
} from '../access-request/access-request.policy';

const NONE = new Set<string>();

describe('grant-sla.policy (TC-1007)', () => {
  it('T1: Monday start with N = 2 is due Wednesday; Wednesday is on time and Thursday is 1 working day overdue', () => {
    const dueOn = grantDueOn('2027-03-01', 2, NONE); // Monday -> Wednesday

    expect(dueOn).toBe('2027-03-03');
    expect(grantStanding(dueOn, '2027-03-03', NONE)).toEqual({
      dueOn: '2027-03-03',
      late: false,
      overdueWorkingDays: 0,
    });
    expect(grantStanding(dueOn, '2027-03-04', NONE)).toEqual({
      dueOn: '2027-03-03',
      late: true,
      overdueWorkingDays: 1,
    });
  });

  it('T2: Friday start with Monday holiday and N = 2 is due the following Wednesday', () => {
    const holiday = new Set(['2027-03-08']); // Monday

    expect(grantDueOn('2027-03-05', 2, holiday)).toBe('2027-03-10'); // Friday -> Tue (1), Wed (2)
  });

  it('T3: falls back to submittedAt when approvedAt is null (one-step internal-free request)', () => {
    const submittedAt = new Date('2027-03-01T02:00:00.000Z');
    const decidedAt = new Date('2027-03-02T04:00:00.000Z');

    expect(
      grantStartOf({
        requestState: 'AWAITING_EXECUTION',
        submittedAt,
        steps: [],
      }),
    ).toEqual(submittedAt);
    expect(
      grantStartOf({
        requestState: 'AWAITING_EXECUTION',
        submittedAt,
        steps: [{ kind: 'NEED', state: 'APPROVED', createdAt: submittedAt, decidedAt }],
      }),
    ).toEqual(decidedAt);
  });

  it('T3b (I-1): uses decidedAt of a NEED step ended NOT_REQUIRED after submission without changing approvedAtOf (KPI-2)', () => {
    const submittedAt = new Date('2027-03-01T02:00:00.000Z');
    const endedAt = new Date('2027-03-08T04:00:00.000Z');
    const facts = {
      requestState: 'AWAITING_EXECUTION',
      submittedAt,
      steps: [{ kind: 'NEED' as const, state: 'NOT_REQUIRED', createdAt: submittedAt, decidedAt: endedAt }],
    };

    expect(approvedAtOf(facts)).toBeNull();
    expect(grantStartOf(facts)).toEqual(endedAt);
    expect(
      grantStartOf({
        requestState: 'AWAITING_EXECUTION',
        submittedAt,
        steps: [{ kind: 'NEED', state: 'NOT_REQUIRED', createdAt: submittedAt, decidedAt: null }],
      }),
    ).toEqual(submittedAt);
  });

  it('T4: only AWAITING_EXECUTION and EXECUTING non-RENEWAL requests are grant SLA subjects', () => {
    expect(isGrantSubject('AWAITING_EXECUTION', 'GRANT')).toBe(true);
    expect(isGrantSubject('EXECUTING', 'GROUP_GRANT')).toBe(true);
    expect(isGrantSubject('AWAITING_EXECUTION', 'SERVICE_ACCOUNT')).toBe(true);
    expect(isGrantSubject('COMPLETED', 'GRANT')).toBe(false);
    expect(isGrantSubject('FAILED', 'GRANT')).toBe(false);
    expect(isGrantSubject('CANCELLED', 'GRANT')).toBe(false);
    expect(isGrantSubject('AWAITING_REQUESTER_REVISION', 'GRANT')).toBe(false);
    expect(isGrantSubject('AWAITING_IT_CLOSE', 'GRANT')).toBe(false);
    expect(isGrantSubject('AWAITING_EXECUTION', 'RENEWAL')).toBe(false);
    expect(isGrantSubject('EXECUTING', 'RENEWAL')).toBe(false);
  });

  it('computes due_at as the end of dueOn in the organization time zone', () => {
    expect(grantDueAt('2027-03-03', 'Asia/Ho_Chi_Minh').toISOString()).toBe('2027-03-03T16:59:59.999Z');
  });
});
