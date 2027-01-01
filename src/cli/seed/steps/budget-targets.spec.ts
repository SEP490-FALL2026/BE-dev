import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SHARED_DEMO_V5 as F } from '../fixture/shared-demo-v5';
import type { DemoFixture } from '../fixture/demo-fixture.types';
import {
  baseFor,
  baseForFixedBudget,
  currentYearCeilingFor,
  DEFAULT_RESERVE_PERCENT,
  expectedOf,
  lastClosedMonth,
  lightOf as targetLightOf,
  checksOf,
  nextYearBaselineAmount,
  nextYearProposedAmount,
  releasedOnGrant,
  roundUpTo,
  tightBaseFor,
  tightPlanFor,
} from './budget-targets';
import { poolReserveFor } from './pool-reserve.policy';

/*
 * The rules of the light, copied from `budget-review.policy.ts` (the seed cannot import a module: arch:check). The copy in this file judges what the copy of
 * `budget-targets.ts` chose, and a text test below catches a policy that moved.
 */
const paceOf = (spent: bigint, base: bigint, month: number): bigint | null => {
  if (base <= 0n) return null;
  const scheduled = base * BigInt(month);

  return (spent * 12n * 10_000n + scheduled - 1n) / scheduled;
};

const lightOf = (input: { month: number; base: bigint; reserve: bigint; forecast: bigint; pace: bigint | null }) => {
  if (input.forecast > input.base + input.reserve) return 'RED';
  if (input.forecast > input.base || (input.pace !== null && input.pace > 11_000n)) return 'YELLOW';
  if (input.month >= 6 && input.forecast * 100n < 70n * input.base) return 'UNDER';

  return 'GREEN';
};

const days = (year: number): string[] => {
  const count = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 366 : 365;
  return Array.from({ length: count }, (_, offset) =>
    new Date(Date.UTC(year, 0, 1 + offset)).toISOString().slice(0, 10),
  );
};

/** The outcome the server gives a check with `room` left of the base and `reserve` beside it (`BR-MF1-06e`), written here and not read from `satisfies`. */
const outcomeOf = (used: number, room: number, reserve: number) =>
  used <= room ? 'WITHIN' : used <= room + reserve ? 'USES' : 'BLOCKED';

/** The dataset with a light named for each department that has a budget, so that the rules of the light are exercised on all four lights. */
const LIGHTS: DemoFixture = {
  ...F,
  budgets: [
    { department: 'ENG', base: '90000000', light: 'UNDER' },
    { department: 'ITO', base: '25000000', light: 'GREEN' },
    {
      department: 'FIN',
      base: '14000000',
      light: 'YELLOW',
      reserve: { percent: 60, reason: 'Phòng có khoản phát sinh theo kỳ đối soát.' },
    },
    { department: 'DES', base: '52000000', light: 'YELLOW' },
  ],
};

it('reads per-line monthly prices from lines[] when estimating requests on multi-line subscriptions (W3-28)', () => {
  const request = (planKey: string) => ({
    ...F,
    requests: [
      {
        key: 'RM',
        requester: 'NV-ITA2',
        plan: planKey,
        termMonths: 1,
        target: 'AWAITING_EXECUTION' as const,
        summary: 'x',
        reason: 'x',
      },
    ],
  });

  expect(expectedOf(request('claude-team-standard'), 'ITO', '2026-11-01').committed).toBe(625_000);
  expect(expectedOf(request('claude-team-standard'), 'ITO', '2026-11-17').committed).toBe(1_250_000);
  expect(expectedOf(request('claude-team-premium'), 'ITO', '2026-11-01').committed).toBe(3_125_000);
});

const DAYS = ['2026-11-17', '2026-10-01', '2026-12-31'];

describe('the month the latest review closes (T9b)', () => {
  it('VD-1: returns the previous calendar month of today (0 in January)', () => {
    expect(lastClosedMonth('2026-12-31')).toBe(11);
    expect(lastClosedMonth('2026-12-22')).toBe(11);
    expect(lastClosedMonth('2026-11-17')).toBe(10);
    expect(lastClosedMonth('2027-01-05')).toBe(0);
  });

  it('is the month before the day of the seed (0 in January)', () => {
    expect(lastClosedMonth('2026-11-17')).toBe(10);
    expect(lastClosedMonth('2026-12-31')).toBe(11);
    expect(lastClosedMonth('2026-10-01')).toBe(9);
    expect(lastClosedMonth('2026-05-10')).toBe(4);
    expect(lastClosedMonth('2026-01-05')).toBe(0);
  });
});

describe('what a department is expected to have spent, held and waiting (expectedOf)', () => {
  it('counts the seats of the pool through the month before the day of the seed', () => {
    expect(expectedOf(F, 'FIN', '2026-11-17')).toMatchObject({ month: 10 });
    expect(expectedOf(F, 'FIN', '2026-10-01')).toMatchObject({ month: 9 });
  });

  it.each([
    ['2026-11-17', { ENG: 6_471_000, ITO: 14_493_097, DES: 5_700_000, FIN: 5_961_000 }],
    ['2026-10-01', { ENG: 7_704_000, ITO: 18_945_290, DES: 7_600_000, FIN: 7_819_333 }],
    ['2026-12-31', { ENG: 6_471_000, ITO: 14_272_667, DES: 5_700_000, FIN: 5_961_000 }],
  ])('charges the actual days from the grant through the last closed month at %s', (today, spent) => {
    for (const [department, total] of Object.entries(spent)) {
      expect(expectedOf(F, department, today).spentThrough).toBe(total);
    }
  });

  it('has nothing spent in the months before the first of the year of the seed', () => {
    expect(expectedOf(F, 'FIN', '2026-01-05')).toMatchObject({ month: 0, spentThrough: 0 });
  });

  it('puts the cost of a request in the department of its requester, held once it is decided and waiting while it is not', () => {
    const none = expectedOf({ ...F, requests: [] }, 'ENG', '2026-11-17');
    const withRequests = expectedOf(F, 'ENG', '2026-11-17');

    expect(withRequests.committed + withRequests.pending).toBeGreaterThan(none.committed + none.pending);
    expect(none.committed + none.pending).toBe(0);
  });

  it('L-2: counts only months after lastClosedMonth for runningUncommitted of a K2 seat held from January (W3-08)', () => {
    const subscription = F.subscriptions.find((candidate) => candidate.plan === 'jira-standard')!;
    const price = Number(subscription.unitPrice!.amount);
    const sample = {
      ...F,
      requests: [],
      seats: [
        {
          holder: 'NV-ENG5',
          subscription: subscription.key,
          grantedDaysAgo: 400,
        },
      ],
    };

    expect(expectedOf(sample, 'ENG', '2026-11-17').runningUncommitted).toBe(price * 2);
    expect(expectedOf(sample, 'ENG', '2026-10-01').runningUncommitted).toBe(price * 3);
    expect(expectedOf(sample, 'ENG', '2026-01-05').runningUncommitted).toBe(price * 12);
  });
});

describe('the base counted for the light a department must show (baseFor, SPEC S24 item 1)', () => {
  const lightAt = (fixture: DemoFixture, department: string, today: string) => {
    const choice = baseFor(fixture, department, today)!;
    const expected = expectedOf(fixture, department, today);
    const forecast = BigInt(
      expected.spentThrough + expected.runningUncommitted + expected.committed + expected.pending,
    );
    const base = BigInt(choice.base);
    const reserve = (base * BigInt(choice.reservePercent)) / 100n;

    return lightOf({
      month: expected.month,
      base,
      reserve,
      forecast,
      pace: paceOf(BigInt(expected.spentThrough), base, expected.month),
    });
  };

  it.each(DAYS)(
    'gives the departments the lights the fixture names with the Requests of the fixture itself on %s',
    (today) => {
      for (const [department, light] of [
        ['ENG', 'UNDER'],
        ['ITO', 'GREEN'],
        ['FIN', 'YELLOW'],
        ['DES', 'YELLOW'],
      ] as const) {
        expect(lightAt(LIGHTS, department, today)).toBe(light);
        expect(baseFor(LIGHTS, department, today)).toMatchObject({ reachable: true, wanted: light });
      }
    },
  );

  it('keeps the amount of the fixture while nothing is counted for a department, and says that its light cannot be reached', () => {
    const empty = { ...LIGHTS, seats: [], requests: [] };
    for (const today of DAYS) {
      expect(baseFor(empty, 'FIN', today)).toMatchObject({ base: 14_000_000, light: 'UNDER', reachable: false });
    }
  });

  it('counts the people the spending approver refuses out of what a group request holds', () => {
    const group = (rejectedLines?: string[]) => ({
      ...F,
      requests: [
        {
          key: 'RG',
          requester: 'NV-DESH',
          beneficiaries: ['NV-DES1', 'NV-DES2'],
          plan: 'figma-professional',
          termMonths: 1,
          target: 'AWAITING_EXECUTION' as const,
          ...(rejectedLines ? { rejectedLines } : {}),
          summary: 'x',
          reason: 'x',
        },
      ],
    });
    const price = 500_000;

    expect(expectedOf(group(), 'DES', '2026-11-01').committed).toBe(price * 2);
    expect(expectedOf(group(['NV-DES2']), 'DES', '2026-11-01').committed).toBe(price);
    expect(expectedOf(group(['NV-DES2']), 'DES', '2026-11-17').committed).toBe(price * 2);
  });

  it('asks the reserve the fixture names for Finance and the default for the others, and asks nothing of a department without a light', () => {
    expect(baseFor(LIGHTS, 'FIN', '2026-11-17')).toMatchObject({ reservePercent: 60 });
    expect(baseFor(LIGHTS, 'ENG', '2026-11-17')).toMatchObject({ reservePercent: 10 });
    expect(baseFor(F, 'ITO', '2026-11-17')).toMatchObject({ reservePercent: 0 });
    for (const department of ['ENG', 'DES', 'FIN']) expect(baseFor(F, department, '2026-11-17')).toBeNull();
  });

  it('rounds the base up to a whole thousand when that keeps the light, and to a finer step when it would not', () => {
    for (const department of ['ENG', 'ITO', 'FIN']) {
      expect(baseFor(LIGHTS, department, '2026-11-17')!.base % 1_000).toBe(0);
    }
    expect(roundUpTo(10_000_001, 1_000_000)).toBe(11_000_000);
    expect(roundUpTo(10_000_000, 1_000_000)).toBe(10_000_000);
  });

  it('keeps ENG at the amount of its BM-10 or more, wide enough to give up 5 million on the next day and still cover the forecast', () => {
    for (const today of DAYS) {
      const choice = baseFor(LIGHTS, 'ENG', today)!;
      const expected = expectedOf(LIGHTS, 'ENG', today);
      const forecast = expected.spentThrough + expected.runningUncommitted + expected.committed + expected.pending;

      expect(choice.base).toBeGreaterThanOrEqual(90_000_000);
      expect(choice.base - 5_000_000).toBeGreaterThanOrEqual(forecast);
    }
  });

  it('keeps Finance in yellow with a forecast above the base and within the base and its 60 % reserve', () => {
    for (const today of DAYS) {
      const choice = baseFor(LIGHTS, 'FIN', today)!;
      const expected = expectedOf(LIGHTS, 'FIN', today);
      const forecast = expected.spentThrough + expected.runningUncommitted + expected.committed + expected.pending;

      expect(forecast).toBeGreaterThan(choice.base);
      expect(forecast).toBeLessThanOrEqual(choice.base * 1.6);
    }
  });

  it('does not throw when the day is too early for a light to be reached: it says which is not reached', () => {
    const early = baseFor(LIGHTS, 'ENG', '2026-05-10')!;

    expect(early.reachable).toBe(false);
    expect(early.base).toBeGreaterThan(0);
    expect(() => baseFor(LIGHTS, 'FIN', '2026-01-05')).not.toThrow();
  });

  it('names the departments of the fixture that carry a light, and no other', () => {
    expect(
      F.budgets
        .filter((budget) => budget.light !== undefined)
        .map((budget) => budget.department)
        .sort(),
    ).toEqual(['ITO']);
    expect(F.budgets.filter((budget) => budget.tight).map((budget) => budget.department)).toEqual(['DES', 'FIN']);
  });

  it('sizes the tight bases of DES and FIN across calendar months and baseline seats, and the budgets stay under the ceiling', () => {
    for (const today of ['2026-10-01', '2026-11-26', '2026-12-31']) {
      for (const department of ['DES', 'FIN']) {
        const plan = tightPlanFor(F, department, today)!;

        expect(plan.base).toBeGreaterThan(0);
        expect(plan.reservePercent).toBeGreaterThan(0);
      }
      const totalWithReserve = F.budgets.reduce((sum, entry) => {
        const tight = tightPlanFor(F, entry.department, today);
        const chosen = tight?.base ?? baseFor(F, entry.department, today)?.base ?? Number(entry.base);
        const pct = tight?.reservePercent ?? entry.reserve?.percent ?? 10;

        return sum + BigInt(chosen) + (BigInt(chosen) * BigInt(Math.round(pct * 100))) / 10_000n;
      }, 0n);
      const poolReserve = poolReserveFor({ fixture: F, today });
      const ceiling = BigInt(Math.max(Number(F.cycle.annualCeiling), currentYearCeilingFor(F, today, poolReserve)));
      expect(totalWithReserve).toBeLessThanOrEqual(ceiling - BigInt(poolReserve));
    }
  });

  it('VD-7A2b: keeps ITO GREEN on every day of 2027 and 2028 under +-10% scaling, never exceeds Jan 1 from Feb onward, and hits exact 2027 milestones', () => {
    for (const year of [2027, 2028]) {
      const jan1 = baseFor(F, 'ITO', `${year}-01-01`)!.base;
      for (const day of days(year)) {
        const choice = baseFor(F, 'ITO', day)!;
        const forecast =
          choice.expected.spentThrough +
          choice.expected.runningUncommitted +
          choice.expected.committed +
          choice.expected.pending;
        const reserve = Math.round((choice.base * choice.reservePercent) / 100);
        for (const scale of [0.9, 1, 1.1]) {
          expect(
            targetLightOf({
              month: choice.expected.month,
              base: choice.base,
              reserve,
              forecast: forecast * scale,
              spent: choice.expected.spentThrough * scale,
            }),
          ).toBe('GREEN');
        }
        if (day.slice(5, 7) >= '02') {
          expect(choice.base).toBeLessThanOrEqual(jan1);
        }
      }
    }
    expect(baseFor(F, 'ITO', '2027-01-02')!.base).toBe(88_000_000);
    expect(baseFor(F, 'ITO', '2027-02-15')!.base).toBe(86_000_000);
    expect(baseFor(F, 'ITO', '2027-03-15')!.base).toBe(85_000_000);
    expect(baseFor(F, 'ITO', '2027-06-30')!.base).toBe(68_000_000);
    expect(baseFor(F, 'ITO', '2027-12-31')!.base).toBe(25_000_000);
    expect(baseFor(F, 'ITO', '2026-12-26')!.base).toBe(25_000_000);
  }, 60_000);

  it('VD-7A2c: sizes ITO from spent pace when forecast drops to near-zero expiring seats', () => {
    const expiring: DemoFixture = {
      ...F,
      requests: [],
      seats: F.seats.filter((seat) => seat.holder === 'NV-ITOH').map((seat) => ({ ...seat, endInDays: 1 })),
    };
    for (const day of ['2027-02-15', '2027-03-15']) {
      const choice = baseFor(expiring, 'ITO', day)!;
      expect(choice.base).toBe(15_000_000);
      expect(choice.light).toBe('GREEN');
    }
  });

  it('VD-7A2: satisfies every department request check across all days of 2027 and 2028', () => {
    for (const year of [2027, 2028]) {
      for (const today of days(year)) {
        for (const entry of F.budgets) {
          const tight = tightPlanFor(F, entry.department, today);
          const chosen =
            tight?.base ??
            baseFor(F, entry.department, today)?.base ??
            tightBaseFor(F, entry.department, today) ??
            baseForFixedBudget(F, entry, today);
          const pct = tight?.reservePercent ?? entry.reserve?.percent ?? DEFAULT_RESERVE_PERCENT;
          const expected = expectedOf(F, entry.department, today);
          const room = chosen - (expected.spentThrough + expected.runningUncommitted);
          const reserve = Math.round((chosen * pct) / 100);
          let counted = 0;
          for (const check of checksOf(F, today, entry.department)) {
            if (check.cost > 0) {
              expect([today, entry.department, check.key, outcomeOf(counted + check.cost, room, reserve)]).toEqual([
                today,
                entry.department,
                check.key,
                check.wanted,
              ]);
            }
            counted += check.stays;
          }
        }
      }
    }
  }, 60_000);
});

it('keeps the ENG fixture floor in December and covers the full year’s request checks in January', () => {
  const eng = F.budgets.find(({ department }) => department === 'ENG')!;
  expect(baseForFixedBudget(F, eng, '2026-12-28')).toBe(Number(eng.base));
  expect(baseForFixedBudget(F, eng, '2027-01-02')).toBe(173_000_000);
});

describe('the rules the copy of the policy stands for', () => {
  const source = readFileSync(join(__dirname, '../../../modules/budgets/review/budget-review.policy.ts'), 'utf8');

  it('still say 110 % of the schedule, June, 70 % of the base, red then yellow then under then green', () => {
    expect(source).toContain('PACE_LIMIT_BASIS_POINTS = 11_000n');
    expect(source).toContain('UNDER_FROM_MONTH = 6');
    expect(source).toContain('UNDER_PERCENT = 70n');
    expect(source).toContain('input.forecastMinor > input.baseMinor + input.reserveMinor');
    expect(source).toContain('input.forecastMinor * 100n < UNDER_PERCENT * input.baseMinor');
    expect(source).toContain('(numerator + scheduled - 1n) / scheduled');
  });
});

describe('the budget of next year of a department (FIX-1 A, VD-2: all active K1+K2 seats at D0 + 10%)', () => {
  it.each([
    ['ENG', 83_052_000, 91_358_000],
    ['DES', 49_800_000, 54_780_000],
    ['FIN', 29_844_000, 32_829_000],
    ['ITO', 59_964_000, 65_961_000],
    ['HCN', 9_756_000, 10_732_000],
  ])('VD-2: counts all active K1+K2 seats at D0 for %s (annual=%i, proposed=%i)', (department, annual, proposed) => {
    expect(nextYearBaselineAmount(F, department)).toBe(annual);
    expect(nextYearProposedAmount(F, department)).toBe(proposed);
  });

  it('computes Y+1 from active seats for all five departments (ENG, DES, FIN, ITO, HCN)', () => {
    const counted = F.nextYear.filter((entry) => entry.fromBaselineSeats).map((entry) => entry.department);
    expect(counted).toEqual(['ENG', 'DES', 'FIN', 'ITO', 'HCN']);
  });

  it('is more than the price of the seats the department holds for the months left of the current year', () => {
    for (const department of ['FIN', 'ITO']) {
      const left = expectedOf(F, '2026-12-01', department);
      expect(nextYearBaselineAmount(F, department)).toBeGreaterThan(left.runningUncommitted);
    }
  });
});

/**
 * The tight departments (DES, FIN) must give R17 and R18 the reserve and block R20 and R19 on whatever day of the month the seed runs. The server gives back
 * the days of the month of the grant that came before it (`M-10`, `seat-release.policy.ts`), so on the 2nd of December the held commitments of DES are
 * 68.549 lower than a whole month each: a base counted from whole months let R20 slip into the reserve on 02/12 (exit 4 of `ops:seed`).
 */
describe('the days before the grant that go back, and the outcomes of the tight departments on any day (M-10)', () => {
  const request = (key: string) => F.requests.find((candidate) => candidate.key === key)!;
  const DES_COMPLETED = ['R33', 'R37', 'R38'];

  it('gives back nothing on the first of a month, whatever the day of the year', () => {
    for (const day of ['2026-01-01', '2026-06-01', '2026-12-01']) {
      for (const key of DES_COMPLETED) expect(releasedOnGrant(F, day, request(key))).toBe(0);
    }
  });

  it('gives back the share of the days before the grant, rounded half up for each seat: 52.419 for DES on 02/12', () => {
    // Figma 500.000, Canva 625.000, Figma 500.000 a month, one day of 31.
    expect(DES_COMPLETED.map((key) => releasedOnGrant(F, '2026-12-02', request(key)))).toEqual([
      16_129, 20_161, 16_129,
    ]);
    // The 31st: thirty days of 31.
    expect(releasedOnGrant(F, '2026-12-31', request('R38'))).toBe(483_871);
  });

  it('gives back nothing for a request that is not granted yet, a plan that is not K2, or a refused line', () => {
    expect(releasedOnGrant(F, '2026-12-02', request('R29'))).toBe(0); // EXECUTING: the seat is not granted
    expect(releasedOnGrant(F, '2026-12-02', request('R26'))).toBe(0); // AWAITING_EXECUTION
    expect(releasedOnGrant(F, '2026-12-02', request('R39'))).toBe(0); // K1: its commitment does not go back by day
    const refused = {
      ...request('R38'),
      target: 'COMPLETED' as const,
      beneficiaries: ['NV-DES3', 'NV-DES1'],
      rejectedLines: ['NV-DES1'],
    };
    expect(releasedOnGrant(F, '2026-12-02', refused)).toBe(releasedOnGrant(F, '2026-12-02', request('R38')));
  });

  it('keeps the rule of the server where this copy reads it: only a K2 right gives back the days before the grant', () => {
    const source = readFileSync(join(__dirname, '../../../modules/requests/grant/seat-release.policy.ts'), 'utf8');
    expect(source).toContain("export const releasesBeforeGrant = (kind: ProvisioningKind): boolean => kind === 'K2';");
    expect(source).toContain(
      'releaseOnLateGrant({ monthlyMinor: commitment.seatMonthlyMinor, grantedOn, firstMonth: first })',
    );
  });

  it('finds a base for DES and FIN on every day of the year that gives R17 and R18 the reserve and blocks R20 and R19', () => {
    for (const today of days(2026)) {
      for (const [department, wantedByKey] of [
        ['DES', { R17: 'USES', R18: 'USES', R20: 'BLOCKED' }],
        ['FIN', { R19: 'BLOCKED' }],
      ] as const) {
        const plan = tightPlanFor(F, department, today);
        expect([today, department, plan === null]).toEqual([today, department, false]);
        const expected = expectedOf(F, department, today);
        const room = plan!.base - (expected.spentThrough + expected.runningUncommitted);
        const reserve = Math.round((plan!.base * plan!.reservePercent) / 100);
        // Walk the checks in the order the fixture sends them, and read the outcome of each.
        let counted = 0;
        const outcomes: Record<string, string> = {};
        for (const check of checksOf(F, today, department)) {
          if (check.cost > 0) outcomes[check.key] = outcomeOf(counted + check.cost, room, reserve);
          counted += check.stays;
        }
        for (const [key, wanted] of Object.entries(wantedByKey)) {
          expect([today, department, key, outcomes[key]]).toEqual([today, department, key, wanted]);
        }
      }
    }
  });
});
