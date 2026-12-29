import {
  periodKeyOf,
  runningUncommittedWithFlagsByCostCenter,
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

const run = (seats: RunningUncommittedSeat[], over: Partial<RunningUncommittedInput> = {}): Map<string, bigint> =>
  runningUncommittedWithFlagsByCostCenter({
    year: NEXT_YEAR,
    today: TODAY,
    seats,
    periodBySubscriptionPlan: new Map([
      [periodKeyOf('sub-1', 'plan-1'), { monthlyPriceMinor: PRICE, startDate: '2026-01-01' }],
    ]),
    commitmentByRequest: new Map(),
    runMonthsBySubscription: new Map(),
    ...over,
  }).totals;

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

describe('running uncommitted cost of the year after: a seat a Request asked for counts what the approval kept of it', () => {
  const requested = (over: Partial<RunningUncommittedSeat> = {}) =>
    seat({ source: 'REQUEST', requestId: 'req-1', ...over });
  const keptOfSeat = (entries: [string, RunningUncommittedKept][]): ReadonlyMap<string, RunningUncommittedKept> =>
    new Map(entries);
  const share = (costCenterId: string, amountMinor: bigint): RunningUncommittedKept => ({ costCenterId, amountMinor });

  it('counts the part kept of the seat, not twelve months of the price', () => {
    const result = run([requested()], { keptNextYearBySeat: keptOfSeat([['asg-1', share(CC_ENG, 3_300_000n)]]) });

    expect(result.get(CC_ENG)).toBe(3_300_000n);
  });

  it('counts each standing seat of a group by the share of its person: 3 people, one grant failed, two seats stand (6.000.000 and 4.500.000) = 10.500.000', () => {
    const seats = [requested({ assignmentId: 'a-1' }), requested({ assignmentId: 'a-2' })];
    const result = run(seats, {
      keptNextYearBySeat: keptOfSeat([
        ['a-1', share(CC_ENG, 6_000_000n)],
        ['a-2', share(CC_ENG, 4_500_000n)],
      ]),
    });

    expect(result.get(CC_ENG)).toBe(10_500_000n);
  });

  it('counts it in the Cost Center it was kept in', () => {
    const result = run([requested({ costCenterId: CC_FIN })], {
      keptNextYearBySeat: keptOfSeat([['asg-1', share(CC_ENG, 1_000_000n)]]),
    });

    expect(result.get(CC_ENG)).toBe(1_000_000n);
    expect(result.get(CC_FIN)).toBeUndefined();
  });

  it('counts the seat of a request that kept nothing until its last day: nothing when it ends this year, one month when it ends on 18/01', () => {
    expect(run([requested({ expectedEndOn: '2026-12-09' })]).get(CC_ENG) ?? 0n).toBe(0n);
    expect(run([requested({ expectedEndOn: '2027-01-18' })]).get(CC_ENG)).toBe(500_000n);
  });

  it('counts the amount worked out for the seat, 0 included, and never falls back to the months', () => {
    const result = run([requested()], { keptNextYearBySeat: keptOfSeat([['asg-1', share(CC_ENG, 0n)]]) });

    expect(result.get(CC_ENG) ?? 0n).toBe(0n);
  });

  it('counts nothing once the year after holds a commitment of the request (no double count with the pass of 01/01)', () => {
    const held: [string, RunningUncommittedCommitment][] = [['req-1', { state: 'HELD', costCenterId: CC_ENG }]];
    const result = run([requested()], {
      commitmentByRequest: new Map(held),
      keptNextYearBySeat: keptOfSeat([['asg-1', share(CC_ENG, 3_300_000n)]]),
    });

    expect(result.get(CC_ENG) ?? 0n).toBe(0n);
  });

  it('M2: counts nothing for a seat of a request whose year after is held, whichever Cost Center the holder is in now (the part kept is added to the Cost Center of the request)', () => {
    const held: [string, RunningUncommittedCommitment][] = [['req-1', { state: 'HELD', costCenterId: CC_ENG }]];
    const result = run([requested({ costCenterId: CC_FIN })], {
      commitmentByRequest: new Map(held),
      keptNextYearBySeat: keptOfSeat([['asg-1', share(CC_ENG, 3_300_000n)]]),
    });

    expect(result.get(CC_ENG) ?? 0n).toBe(0n);
    expect(result.get(CC_FIN) ?? 0n).toBe(0n);
  });

  it('M2: a commitment of the year after that is not held (released, spent) does not keep the part kept of its seat out', () => {
    const released: [string, RunningUncommittedCommitment][] = [['req-1', { state: 'RELEASED', costCenterId: CC_ENG }]];
    const result = run([requested({ costCenterId: CC_FIN })], {
      commitmentByRequest: new Map(released),
      keptNextYearBySeat: keptOfSeat([['asg-1', share(CC_ENG, 3_300_000n)]]),
    });

    expect(result.get(CC_ENG)).toBe(3_300_000n);
  });

  it('leaves out the requests the caller reads on their own (exceptRequestIds)', () => {
    const result = run([requested()], {
      exceptRequestIds: new Set(['req-1']),
      keptNextYearBySeat: keptOfSeat([['asg-1', share(CC_ENG, 3_300_000n)]]),
    });

    expect(result.get(CC_ENG) ?? 0n).toBe(0n);
  });

  it('does not read what was kept of the year after when the year asked for is this year (characterization)', () => {
    const current = run([requested()], {
      year: 2026,
      runMonthsBySubscription: new Map([['sub-1', new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])]]),
      keptNextYearBySeat: keptOfSeat([['asg-1', share(CC_ENG, 3_300_000n)]]),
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
    const k1Run = (seats: RunningUncommittedK1Seat[], year: number, today: string = TODAY) =>
      runningUncommittedWithFlagsByCostCenter({
        year,
        today,
        seats: [],
        periodBySubscriptionPlan: new Map(),
        commitmentByRequest: new Map(),
        runMonthsBySubscription: new Map(),
        k1UnrequestedSeats: seats,
        k1ReferencePriceByPlan: new Map([['plan-k1', PRICE]]),
      }).totals;

    it('counts nothing of the year after for a seat whose right ends on 09/12 of this year', () => {
      expect(k1Run([k1({ expectedEndOn: '2026-12-09' })], NEXT_YEAR).get(CC_ENG) ?? 0n).toBe(0n);
    });

    it('counts one month for a seat whose right ends on 18/01 of the year after, twelve for one with no end', () => {
      expect(k1Run([k1({ expectedEndOn: '2027-01-18' })], NEXT_YEAR).get(CC_ENG)).toBe(500_000n);
      expect(k1Run([k1()], NEXT_YEAR).get(CC_ENG)).toBe(6_000_000n);
    });

    it('stops this year at the expected end as well: today 01/10, ends 15/11 = October and November (1.000.000); with no end October to December (1.500.000)', () => {
      expect(k1Run([k1({ expectedEndOn: '2026-11-15' })], 2026, '2026-10-01').get(CC_ENG)).toBe(1_000_000n);
      expect(k1Run([k1()], 2026, '2026-10-01').get(CC_ENG)).toBe(1_500_000n);
    });
  });
});
