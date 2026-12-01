import {
  periodKeyOf,
  runningUncommittedByCostCenter,
  type RunningUncommittedCommitment,
  type RunningUncommittedInput,
  type RunningUncommittedK1Seat,
  type RunningUncommittedKept,
  type RunningUncommittedSeat,
} from './running-uncommitted.policy';

/**
 * The year after (`Y+1`) of the running uncommitted cost (redesign W8 B1; Owner D-10/F7 "tới ngày cuối của seat", `QĐ-104a`): a seat with no
 * Request counts until its last day; a seat a Request asked for counts what the approval kept of the year after, once for the request.
 */

const CC_ENG = 'cc-eng';
const CC_FIN = 'cc-fin';
const TODAY = '2026-12-01';
const NEXT_YEAR = 2027;
const PRICE = 500_000n;

const seat = (over: Partial<RunningUncommittedSeat> = {}): RunningUncommittedSeat => ({
  assignmentId: 'asg-1',
  subscriptionId: 'sub-1',
  planId: 'plan-1',
  requestId: null,
  source: 'BASELINE',
  costCenterId: CC_ENG,
  heldFrom: '2026-01-01',
  heldUntil: null,
  expectedEndOn: null,
  ...over,
});

const run = (
  seats: RunningUncommittedSeat[],
  over: Partial<RunningUncommittedInput> = {},
): ReturnType<typeof runningUncommittedByCostCenter> =>
  runningUncommittedByCostCenter({
    year: NEXT_YEAR,
    today: TODAY,
    seats,
    periodBySubscriptionPlan: new Map([
      [periodKeyOf('sub-1', 'plan-1'), { monthlyPriceMinor: PRICE, startDate: '2026-01-01' }],
    ]),
    commitmentByRequest: new Map(),
    runMonthsBySubscription: new Map(),
    ...over,
  });

const kept = (entries: [string, RunningUncommittedKept][]): ReadonlyMap<string, RunningUncommittedKept> =>
  new Map(entries);

describe('running uncommitted cost of the year after: a seat with no Request counts until its last day', () => {
  it('counts nothing for a seat whose right ends on 09/12 of this year', () => {
    const result = run([seat({ expectedEndOn: '2026-12-09' })]);

    expect(result.get(CC_ENG) ?? 0n).toBe(0n);
  });

  it('counts one month (500.000) for a seat whose right ends on 18/01 of the year after', () => {
    const result = run([seat({ expectedEndOn: '2027-01-18' })]);

    expect(result.get(CC_ENG)).toBe(500_000n);
  });

  it('counts twelve months (6.000.000) for a seat with no end day', () => {
    const result = run([seat()]);

    expect(result.get(CC_ENG)).toBe(6_000_000n);
  });

  it('stops at the earlier of the day before the period closes and the expected end', () => {
    const closesFirst = run([seat({ heldUntil: '2027-03-01', expectedEndOn: '2027-06-30' })]);
    const endsFirst = run([seat({ heldUntil: '2027-09-01', expectedEndOn: '2027-04-10' })]);

    expect(closesFirst.get(CC_ENG)).toBe(1_000_000n);
    expect(endsFirst.get(CC_ENG)).toBe(2_000_000n);
  });

  it('still counts December this year for a seat whose right ends on 09/12 and whose run of December is not made (characterization)', () => {
    const current = run([seat({ expectedEndOn: '2026-12-09' })], {
      year: 2026,
      runMonthsBySubscription: new Map([['sub-1', new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])]]),
    });

    expect(current.get(CC_ENG)).toBe(500_000n);
  });
});

describe('running uncommitted cost of the year after: a seat a Request asked for counts what the approval kept', () => {
  const requested = (over: Partial<RunningUncommittedSeat> = {}) =>
    seat({ source: 'REQUEST', requestId: 'req-1', ...over });

  it('counts the part kept at the approval, not twelve months of the price', () => {
    const result = run([requested()], {
      keptNextYearByRequest: kept([['req-1', { costCenterId: CC_ENG, amountMinor: 3_300_000n }]]),
    });

    expect(result.get(CC_ENG)).toBe(3_300_000n);
  });

  it('counts it once for a request that has several seats', () => {
    const result = run([requested({ assignmentId: 'a1' }), requested({ assignmentId: 'a2' })], {
      keptNextYearByRequest: kept([['req-1', { costCenterId: CC_ENG, amountMinor: 3_300_000n }]]),
    });

    expect(result.get(CC_ENG)).toBe(3_300_000n);
  });

  it('counts it in the Cost Center it was kept in', () => {
    const result = run([requested({ costCenterId: CC_FIN })], {
      keptNextYearByRequest: kept([['req-1', { costCenterId: CC_ENG, amountMinor: 1_000_000n }]]),
    });

    expect(result.get(CC_ENG)).toBe(1_000_000n);
    expect(result.get(CC_FIN)).toBeUndefined();
  });

  it('counts nothing when the approval kept nothing and the right ends this year', () => {
    const result = run([requested({ expectedEndOn: '2026-12-09' })]);

    expect(result.get(CC_ENG) ?? 0n).toBe(0n);
  });

  it('counts the seat until its last day when the approval kept no number', () => {
    const result = run([requested({ expectedEndOn: '2027-01-18' })]);

    expect(result.get(CC_ENG)).toBe(500_000n);
  });

  it('counts nothing once the year after holds a commitment of the request (no double count with the pass of 01/01)', () => {
    const held: [string, RunningUncommittedCommitment][] = [['req-1', { state: 'HELD', costCenterId: CC_ENG }]];
    const result = run([requested()], {
      commitmentByRequest: new Map(held),
      keptNextYearByRequest: kept([['req-1', { costCenterId: CC_ENG, amountMinor: 3_300_000n }]]),
    });

    expect(result.get(CC_ENG) ?? 0n).toBe(0n);
  });

  it('leaves out the requests the caller reads on their own (exceptRequestIds)', () => {
    const result = run([requested()], {
      exceptRequestIds: new Set(['req-1']),
      keptNextYearByRequest: kept([['req-1', { costCenterId: CC_ENG, amountMinor: 3_300_000n }]]),
    });

    expect(result.get(CC_ENG) ?? 0n).toBe(0n);
  });

  it('does not read what was kept for the year after when the year asked for is this year (characterization)', () => {
    const current = run([requested()], {
      year: 2026,
      runMonthsBySubscription: new Map([['sub-1', new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])]]),
      keptNextYearByRequest: kept([['req-1', { costCenterId: CC_ENG, amountMinor: 3_300_000n }]]),
    });

    expect(current.get(CC_ENG)).toBe(500_000n);
  });
});

describe('running uncommitted cost stops at the last day of the seat in every year (N1, N2 of the budget audit)', () => {
  const MID_YEAR = '2026-07-08';
  const runsThroughJune = new Map([['sub-1', new Set([1, 2, 3, 4, 5, 6])]]);
  const expensed: [string, RunningUncommittedCommitment][] = [['req-1', { state: 'EXPENSED', costCenterId: CC_ENG }]];
  const requested = (over: Partial<RunningUncommittedSeat> = {}) =>
    seat({ source: 'REQUEST', requestId: 'req-1', ...over });

  it('N1: this year, a Request seat whose commitment is spent stops at its expected end (ends 15/03, runs through June: nothing left)', () => {
    const result = run([requested({ expectedEndOn: '2026-03-15' })], {
      year: 2026,
      today: MID_YEAR,
      commitmentByRequest: new Map(expensed),
      runMonthsBySubscription: runsThroughJune,
    });

    expect(result.get(CC_ENG) ?? 0n).toBe(0n);
  });

  it('N1: this year, it counts the months from the next run to the month of the expected end (ends 20/09: July, August, September)', () => {
    const result = run([requested({ expectedEndOn: '2026-09-20' })], {
      year: 2026,
      today: MID_YEAR,
      commitmentByRequest: new Map(expensed),
      runMonthsBySubscription: runsThroughJune,
    });

    expect(result.get(CC_ENG)).toBe(1_500_000n);
  });

  it('N1: this year, a seat with no Request stops at its expected end too, and the earlier of it and the period close wins', () => {
    const endsFirst = run([seat({ expectedEndOn: '2026-09-20', heldUntil: '2026-12-01' })], {
      year: 2026,
      today: MID_YEAR,
      runMonthsBySubscription: runsThroughJune,
    });
    const closesFirst = run([seat({ expectedEndOn: '2026-11-20', heldUntil: '2026-09-01' })], {
      year: 2026,
      today: MID_YEAR,
      runMonthsBySubscription: runsThroughJune,
    });

    expect(endsFirst.get(CC_ENG)).toBe(1_500_000n);
    expect(closesFirst.get(CC_ENG)).toBe(1_000_000n);
  });

  describe('N2: an unrequested K1 seat', () => {
    const k1 = (over: Partial<RunningUncommittedK1Seat> = {}): RunningUncommittedK1Seat => ({
      assignmentId: 'k1-1',
      planId: 'plan-k1',
      costCenterId: CC_ENG,
      heldFrom: '2026-01-01',
      heldUntil: null,
      expectedEndOn: null,
      ...over,
    });
    const k1Run = (seats: RunningUncommittedK1Seat[], year: number) =>
      runningUncommittedByCostCenter({
        year,
        today: TODAY,
        seats: [],
        periodBySubscriptionPlan: new Map(),
        commitmentByRequest: new Map(),
        runMonthsBySubscription: new Map(),
        k1UnrequestedSeats: seats,
        k1ReferencePriceByPlan: new Map([['plan-k1', PRICE]]),
      });

    it('counts nothing of the year after for a seat whose right ends on 09/12 of this year', () => {
      expect(k1Run([k1({ expectedEndOn: '2026-12-09' })], NEXT_YEAR).get(CC_ENG) ?? 0n).toBe(0n);
    });

    it('counts one month for a seat whose right ends on 18/01 of the year after, twelve for one with no end', () => {
      expect(k1Run([k1({ expectedEndOn: '2027-01-18' })], NEXT_YEAR).get(CC_ENG)).toBe(500_000n);
      expect(k1Run([k1()], NEXT_YEAR).get(CC_ENG)).toBe(6_000_000n);
    });

    it('stops this year at the expected end as well (ends 31/12 keeps December, today 01/12)', () => {
      expect(k1Run([k1({ expectedEndOn: '2026-12-31' })], 2026).get(CC_ENG)).toBe(500_000n);
    });
  });
});
