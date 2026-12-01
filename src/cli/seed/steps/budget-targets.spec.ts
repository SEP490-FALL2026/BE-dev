import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SHARED_DEMO_V5 as F } from '../fixture/shared-demo-v5';
import type { DemoFixture } from '../fixture/demo-fixture.types';
import {
  baseFor,
  expectedOf,
  lastClosedMonth,
  nextYearBaselineAmount,
  roundUpTo,
  tightPlanFor,
} from './budget-targets';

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
  const plan = 'zoom-workplace-pro';
  const withLines = {
    ...F,
    subscriptions: F.subscriptions.map((subscription) =>
      subscription.plan === plan
        ? {
            ...subscription,
            plan: undefined,
            lines: [
              { plan, monthlyUnitPrice: { amount: '500000', currency: 'VND' as const }, quantity: 1 },
              { plan: 'zoom-premium', monthlyUnitPrice: { amount: '2500000', currency: 'VND' as const }, quantity: 1 },
            ],
          }
        : subscription,
    ),
    applications: F.applications.map((application) =>
      application.key === 'zoom'
        ? {
            ...application,
            plans: [...application.plans, { ...application.plans[0], key: 'zoom-premium', name: 'Premium' }],
          }
        : application,
    ),
  };
  const request = (planKey: string) => ({
    ...withLines,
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

  expect(expectedOf(request(plan), 'ITO', '2026-11-01').committed).toBe(500_000);
  expect(expectedOf(request(plan), 'ITO', '2026-11-17').committed).toBe(1_000_000);
  expect(expectedOf(request('zoom-premium'), 'ITO', '2026-11-01').committed).toBe(2_500_000);
});

const DAYS = ['2026-11-17', '2026-10-01', '2026-12-31'];

describe('the month the latest review closes (T9b)', () => {
  it('is the month before the day of the seed, never past October (the closes of demo.budget-reviews)', () => {
    expect(lastClosedMonth('2026-11-17')).toBe(10);
    expect(lastClosedMonth('2026-12-31')).toBe(10);
    expect(lastClosedMonth('2026-10-01')).toBe(9);
    expect(lastClosedMonth('2026-05-10')).toBe(4);
    expect(lastClosedMonth('2026-01-05')).toBe(0);
  });
});

/**
 * What the first real seed showed (CP1, 18/11): a person the seed creates is placed from the day of the seed, so no seat has cost any department a month that
 * already ended and the review lines show spent = 0. What a department has is what its requests hold and wait for.
 */
describe('what a department is expected to have spent, held and waiting (expectedOf)', () => {
  it('counts the seats of the pool through the month before the day of the seed', () => {
    expect(expectedOf(F, 'FIN', '2026-11-17')).toMatchObject({ month: 10 });
    expect(expectedOf(F, 'FIN', '2026-10-01')).toMatchObject({ month: 9 });
  });

  it('charges no seat for a month that ended before the day of the seed: its holder was placed in the department that day', () => {
    for (const department of ['ENG', 'ITO', 'DES', 'FIN']) {
      for (const today of DAYS) expect(expectedOf(F, department, today).spentThrough).toBe(0);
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
          plan: 'adobe-cc-all-apps',
          termMonths: 1,
          target: 'AWAITING_EXECUTION' as const,
          ...(rejectedLines ? { rejectedLines } : {}),
          summary: 'x',
          reason: 'x',
        },
      ],
    });
    const price = 1_500_000;

    expect(expectedOf(group(), 'DES', '2026-11-01').committed).toBe(price * 2);
    expect(expectedOf(group(['NV-DES2']), 'DES', '2026-11-01').committed).toBe(price);
    expect(expectedOf(group(['NV-DES2']), 'DES', '2026-11-17').committed).toBe(price * 2);
  });

  it('asks the reserve the fixture names for Finance and the default for the others, and asks nothing of a department without a light', () => {
    expect(baseFor(LIGHTS, 'FIN', '2026-11-17')).toMatchObject({ reservePercent: 60 });
    expect(baseFor(LIGHTS, 'ENG', '2026-11-17')).toMatchObject({ reservePercent: 10 });
    expect(baseFor(F, 'ITO', '2026-11-17')).toMatchObject({ reservePercent: 10 });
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

        return sum + BigInt(chosen) + (BigInt(chosen) * BigInt(pct)) / 100n;
      }, 0n);
      expect(totalWithReserve).toBeLessThanOrEqual(BigInt(F.cycle.annualCeiling) - BigInt(F.cycle.sharedPoolReserve));
    }
  });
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

describe('the budget of next year of a department that asks for its baseline seats (SR2, Owner 02/12)', () => {
  /** A year of the seats a department holds from the start, counted here from the catalog and the seats and not from the function under test. */
  const yearOfSeats = (department: string): number =>
    F.seats
      .filter((seat) => F.people.find((person) => person.code === seat.holder)?.department === department)
      .reduce((total, seat) => {
        const subscription = F.subscriptions.find((candidate) => candidate.key === seat.subscription)!;
        return total + Number(subscription.unitPrice!.amount) * 12;
      }, 0);

  it.each(['FIN', 'ITO'])('is a year of the K2 baseline seats of %s, and not nothing', (department) => {
    expect(nextYearBaselineAmount(F, department)).toBe(yearOfSeats(department));
    expect(yearOfSeats(department)).toBeGreaterThan(0);
  });

  it('is what Finance and the head of Finance ask for the next year, FIN and ITO only (the others keep the amount of the fixture)', () => {
    const counted = F.nextYear.filter((entry) => entry.fromBaselineSeats).map((entry) => entry.department);
    expect(counted.sort()).toEqual(['FIN', 'ITO']);
  });

  it('is more than the price of the seats the department holds for the months left of the current year', () => {
    for (const department of ['FIN', 'ITO']) {
      const left = expectedOf(F, '2026-12-01', department);
      expect(nextYearBaselineAmount(F, department)).toBeGreaterThan(left.runningUncommitted);
    }
  });
});
