import {
  periodKeyOf,
  runningUncommittedWithFlagsByCostCenter,
  type RunningUncommittedCommitment,
  type RunningUncommittedPeriod,
  type RunningUncommittedSeat,
} from './running-uncommitted.policy';

const CC_TK = 'cc-tk';
const CC_KT = 'cc-kt';

const seat = (over: Partial<RunningUncommittedSeat> = {}): RunningUncommittedSeat => ({
  assignmentId: 'asg-1',
  subscriptionId: 'sub-1',
  planId: 'plan-1',
  requestId: null,
  source: 'BASELINE',
  costCenterId: CC_TK,
  heldFrom: '2026-01-01',
  heldUntil: null,
  ...over,
});

const period = (over: Partial<RunningUncommittedPeriod> = {}): RunningUncommittedPeriod => ({
  monthlyPriceMinor: 375_000n,
  startDate: '2027-01-01',
  ...over,
});

describe('running cost of a continued seat', () => {
  const held: RunningUncommittedCommitment = { state: 'HELD', costCenterId: CC_TK };
  const commitments = (current: RunningUncommittedCommitment | null) =>
    new Map<string, RunningUncommittedCommitment>([['r1', held], ...(current ? ([['r2', current]] as const) : [])]);

  it.each([
    ['no renewal commitment', commitments(null), 0n],
    ['renewal commitment in the same cost center', commitments(held), 0n],
    ['renewal commitment in another cost center', commitments({ ...held, costCenterId: CC_KT }), 600_000n],
    ['released renewal commitment', commitments({ ...held, state: 'RELEASED' }), 600_000n],
    ['neither request has a commitment', new Map<string, RunningUncommittedCommitment>(), 600_000n],
  ] as const)('uses the old commitment only when the renewal has none: %s', (_, commitmentByRequest, amount) => {
    const total = runningUncommittedWithFlagsByCostCenter({
      year: 2026,
      today: '2026-12-31',
      seats: [seat({ source: 'REQUEST', requestId: 'r2', previousRequestId: 'r1', heldFrom: '2026-12-30' })],
      periodBySubscriptionPlan: new Map([
        [periodKeyOf('sub-1', 'plan-1'), period({ monthlyPriceMinor: 600_000n, startDate: '2026-01-01' })],
      ]),
      commitmentByRequest,
      runMonthsBySubscription: new Map(),
    }).totals;

    expect(total.get(CC_TK) ?? 0n).toBe(amount);
  });

  it.each([
    ['2027-03-15', '2027-03-20', [], 600_000n],
    ['2027-03-15', '2027-04-10', [3], 0n],
    ['2027-04-01', '2027-04-10', [], 0n],
  ] as const)(
    'keeps an uncharged baseline boundary month when the old right ends on %s',
    (renewedEnd, today, runs, amount) => {
      const total = runningUncommittedWithFlagsByCostCenter({
        year: 2027,
        today,
        seats: [
          seat({ source: 'REQUEST', requestId: 'r2', previousRequestId: null, renewedEnd, heldFrom: renewedEnd }),
        ],
        periodBySubscriptionPlan: new Map([[periodKeyOf('sub-1', 'plan-1'), period({ monthlyPriceMinor: 600_000n })]]),
        commitmentByRequest: new Map([['r2', held]]),
        runMonthsBySubscription: new Map([['sub-1', new Set<number>(runs)]]),
      }).totals;

      expect(total.get(CC_TK) ?? 0n).toBe(amount);
    },
  );
});
