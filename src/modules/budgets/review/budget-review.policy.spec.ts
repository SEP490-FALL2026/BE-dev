import {
  asOfMonthOf,
  forecastOfYear,
  isQuarterMonth,
  knownPriceIncrease,
  lightOf,
  paceOf,
  reviewFiguresOf,
  reviewKindOf,
  reviewReminderFor,
  sharedPoolOverReserve,
  reviewedMonthHasEnded,
  variancePpm,
} from './budget-review.policy';
import type { PriceIncreaseItem, ReviewInput } from './budget-review.types';

const TR = 1_000_000n;

const base: ReviewInput = {
  month: 6,
  baseMinor: 300n * TR,
  reserveMinor: 30n * TR,
  spentMinor: 168n * TR,
  spentAfterMonthMinor: 0n,
  committedMinor: 135n * TR,
  pendingMinor: 0n,
  invoiceBasisMinor: 160n * TR,
  invoiceActualMinor: 168n * TR,
  priceIncreaseMinor: 0n,
};

describe('the review of the budget of a Cost Center at the close of a month (RV-1.1; T-RV1)', () => {
  describe('the forecast of the end of the year (R-37, QĐ-111ai)', () => {
    it('T-RV1: base 300 tr, reserve 30 tr, spent 168 tr (160 tr price + 8 tr tax), held 135 tr, June gives k = 0,05, forecast 309,75 tr, pace 112 %, Vàng', () => {
      const figures = reviewFiguresOf(base);

      expect(figures.variancePpm).toBe(50_000n);
      expect(figures.forecastMinor).toBe(309_750_000n);
      expect(figures.paceBasisPoints).toBe(11_200n);
      expect(figures.light).toBe('YELLOW');
    });

    it('is not what the old formula said: the tax is counted on the part still open, never again on what was spent (318,15 tr before)', () => {
      const oldFormula = ((base.spentMinor + base.committedMinor) * base.invoiceActualMinor) / base.invoiceBasisMinor;

      expect(oldFormula).toBe(318_150_000n);
      expect(reviewFiguresOf(base).forecastMinor).toBe(309_750_000n);
    });

    it('T-RV1 distinguishing case: spent 200 tr (180 + 20), held 100 tr gives 311,1 tr, Vàng; the old formula gave 333,3 tr, Đỏ', () => {
      const input: ReviewInput = {
        ...base,
        spentMinor: 200n * TR,
        committedMinor: 100n * TR,
        invoiceBasisMinor: 180n * TR,
        invoiceActualMinor: 200n * TR,
      };
      const oldFormula =
        ((input.spentMinor + input.committedMinor) * input.invoiceActualMinor) / input.invoiceBasisMinor;
      const figures = reviewFiguresOf(input);

      expect(oldFormula).toBe(333_333_333n);
      expect(figures.forecastMinor).toBe(311_111_111n);
      expect(figures.light).toBe('YELLOW');
      expect(lightOf({ ...input, forecastMinor: oldFormula, paceBasisPoints: figures.paceBasisPoints })).toBe('RED');
    });

    it('US-12-21 AC-2: spent 67 tr (64 + 3), held 54 tr, 5 tr waiting for spend approval give 128.765.625 đ, pace 111,7 %, Vàng and not Đỏ', () => {
      const figures = reviewFiguresOf({
        month: 6,
        baseMinor: 120n * TR,
        reserveMinor: 12n * TR,
        spentMinor: 67n * TR,
        spentAfterMonthMinor: 0n,
        committedMinor: 54n * TR,
        pendingMinor: 5n * TR,
        invoiceBasisMinor: 64n * TR,
        invoiceActualMinor: 67n * TR,
        priceIncreaseMinor: 0n,
      });

      expect(figures.forecastMinor).toBe(128_765_625n);
      expect(figures.paceBasisPoints).toBe(11_167n);
      expect(figures.light).toBe('YELLOW');
      expect(figures.remainingMinor).toBe(132n * TR - 67n * TR - 54n * TR - 5n * TR);
    });

    it('with no invoice since the start of the year k is 0: the forecast is what was spent, what is held and what waits', () => {
      const figures = reviewFiguresOf({
        ...base,
        spentMinor: 10n * TR,
        committedMinor: 20n * TR,
        pendingMinor: 5n * TR,
        invoiceBasisMinor: 0n,
        invoiceActualMinor: 0n,
      });

      expect(figures.variancePpm).toBe(0n);
      expect(figures.forecastMinor).toBe(35n * TR);
    });

    it('RV1-03: the pace counts what was spent through the end of the month only, the forecast and the left count what was recorded for later months too', () => {
      // June is closed on 07/07 and an invoice of July (25 tr) is already there: it took the commitment down, so it is in the forecast and out of the pace.
      const figures = reviewFiguresOf({
        ...base,
        spentMinor: 150n * TR,
        spentAfterMonthMinor: 25n * TR,
        committedMinor: 100n * TR,
        invoiceBasisMinor: 150n * TR,
        invoiceActualMinor: 150n * TR,
      });

      expect(figures.paceBasisPoints).toBe(10_000n);
      expect(figures.forecastMinor).toBe(275n * TR);
      expect(figures.remainingMinor).toBe(330n * TR - 150n * TR - 25n * TR - 100n * TR);
      expect(figures.light).toBe('GREEN');
    });

    it('adds the price increase already known to the forecast', () => {
      expect(forecastOfYear({ ...base, priceIncreaseMinor: 2_400_000n })).toBe(309_750_000n + 2_400_000n);
    });

    it('with nothing held and nothing waiting the forecast is what was spent, whatever k is: the tax is never multiplied into what was spent', () => {
      expect(forecastOfYear({ ...base, committedMinor: 0n })).toBe(168n * TR);
    });

    it('W3-08 (D-11): adds runningUncommittedMinor to forecastMinor without multiplying by invoice variance k', () => {
      // W3-08: base 120M, reserve 12M, spent 60M, held 50M, pending 10M, 2 Figma seats x 375k x 6 months = 4.5M -> forecast 124.5M (> base -> YELLOW)
      const w308 = reviewFiguresOf({
        month: 6,
        baseMinor: 120n * TR,
        reserveMinor: 12n * TR,
        spentMinor: 60n * TR,
        spentAfterMonthMinor: 0n,
        committedMinor: 50n * TR,
        pendingMinor: 10n * TR,
        invoiceBasisMinor: 0n,
        invoiceActualMinor: 0n,
        priceIncreaseMinor: 0n,
        runningUncommittedMinor: 4_500_000n,
      });

      expect(w308.forecastMinor).toBe(124_500_000n);
      expect(w308.light).toBe('YELLOW');

      // Mutant killer: with k = 5% (168/160), open (100M) grows to 105M, while runningUncommitted (4.5M) is added flat (NOT 4.725M).
      const withVariance = reviewFiguresOf({
        month: 6,
        baseMinor: 300n * TR,
        reserveMinor: 30n * TR,
        spentMinor: 168n * TR,
        spentAfterMonthMinor: 0n,
        committedMinor: 100n * TR,
        pendingMinor: 0n,
        invoiceBasisMinor: 160n * TR,
        invoiceActualMinor: 168n * TR,
        priceIncreaseMinor: 0n,
        runningUncommittedMinor: 4_500_000n,
      });
      expect(withVariance.forecastMinor).toBe(168n * TR + 105n * TR + 4_500_000n);

      // Boundary: runningUncommitted pushes forecast from exactly base+reserve (YELLOW) to base+reserve+1 (RED).
      const atRed = reviewFiguresOf({
        month: 6,
        baseMinor: 120n * TR,
        reserveMinor: 12n * TR,
        spentMinor: 120n * TR,
        spentAfterMonthMinor: 0n,
        committedMinor: 12n * TR,
        pendingMinor: 0n,
        invoiceBasisMinor: 0n,
        invoiceActualMinor: 0n,
        priceIncreaseMinor: 0n,
        runningUncommittedMinor: 1n,
      });
      expect(atRed.forecastMinor).toBe(132_000_001n);
      expect(atRed.light).toBe('RED');
    });
  });

  describe('variancePpm (the difference of the invoices since the start of the year, in millionths)', () => {
    it('is the tax and fees over the price: 8 over 160 is 50.000 millionths, 20 over 180 rounded half away', () => {
      expect(variancePpm({ invoiceBasisMinor: 160n * TR, invoiceActualMinor: 168n * TR })).toBe(50_000n);
      expect(variancePpm({ invoiceBasisMinor: 180n * TR, invoiceActualMinor: 200n * TR })).toBe(111_111n);
    });

    it('is 0 when there is no invoice', () => {
      expect(variancePpm({ invoiceBasisMinor: 0n, invoiceActualMinor: 0n })).toBe(0n);
    });
  });

  describe('the price increase already known (R-52, US-12-21 AC-7)', () => {
    const item = (over: Partial<PriceIncreaseItem> = {}): PriceIncreaseItem => ({
      committedMonthlyMinor: 1_500_000n,
      seats: 4,
      heldMinor: 24_000_000n,
      monthlyMinor: [1_650_000n, 1_650_000n, 1_650_000n, 1_650_000n],
      ...over,
    });

    it('T-RV1: (1.650.000 - 1.500.000) x 4 seats x 4 months (September to December) = 2.400.000 đ', () => {
      expect(knownPriceIncrease([item()])).toBe(2_400_000n);
    });

    it('RV1-04: every price that takes effect after the month counts, not only the one of the first day after it: a rise from 01/10 known in August is 150.000 x 4 seats x 3 months = 1.800.000 đ', () => {
      expect(knownPriceIncrease([item({ monthlyMinor: [1_500_000n, 1_650_000n, 1_650_000n, 1_650_000n] })])).toBe(
        1_800_000n,
      );
    });

    it('counts each month at its own price: a rise and then a fall back leaves only the months that are above the commitment', () => {
      expect(knownPriceIncrease([item({ monthlyMinor: [1_650_000n, 1_800_000n, 1_400_000n, 1_500_000n] })])).toBe(
        (150_000n + 300_000n) * 4n,
      );
    });

    it('RV1-05: the months the commitment still holds are not rounded up: 20 tr held at 1.500.000 a seat-month is 13,33 seat-months, so 2.000.000 đ and not 4 x 4 x 150.000', () => {
      expect(knownPriceIncrease([item({ heldMinor: 20_000_000n })])).toBe(2_000_000n);
    });

    it('does not count more than the commitment holds: 12 tr held covers two months of four seats, the last two months of the year are not in it', () => {
      expect(knownPriceIncrease([item({ heldMinor: 12_000_000n })])).toBe(1_200_000n);
    });

    it('rounds once for a commitment, half away from zero: 1 seat-month and a third at a rise of 1 đ is 1 đ', () => {
      expect(
        knownPriceIncrease([
          item({
            committedMonthlyMinor: 3n,
            seats: 1,
            heldMinor: 4n,
            monthlyMinor: [4n, 4n],
          }),
        ]),
      ).toBe(1n);
    });

    it('T-RV1: a price that went down adds nothing, it is never taken off (R-52)', () => {
      expect(knownPriceIncrease([item({ monthlyMinor: [1_400_000n, 1_400_000n, 1_400_000n, 1_400_000n] })])).toBe(0n);
    });

    it('adds the commitments that rose and skips the ones that fell, one by one', () => {
      expect(
        knownPriceIncrease([
          item(),
          item({
            committedMonthlyMinor: 300_000n,
            seats: 10,
            heldMinor: 18_000_000n,
            monthlyMinor: Array(6).fill(100_000n) as bigint[],
          }),
          item({
            committedMonthlyMinor: 300_000n,
            seats: 10,
            heldMinor: 18_000_000n,
            monthlyMinor: Array(6).fill(320_000n) as bigint[],
          }),
        ]),
      ).toBe(2_400_000n + 1_200_000n);
    });

    it('is nothing when nothing is held, no seat, no price of a month or no price of a seat to compare with', () => {
      expect(
        knownPriceIncrease([
          item({ heldMinor: 0n }),
          item({ seats: 0 }),
          item({ monthlyMinor: [] }),
          item({ committedMonthlyMinor: 0n }),
        ]),
      ).toBe(0n);
    });
  });

  describe('the pace of spending', () => {
    it('is the spent over the base of the months gone: 168 over (300 x 6 over 12) = 112 %', () => {
      expect(paceOf({ spentMinor: 168n * TR, baseMinor: 300n * TR, month: 6 })).toBe(11_200n);
    });

    it('is nothing when there is no base', () => {
      expect(paceOf({ spentMinor: 1n, baseMinor: 0n, month: 6 })).toBeNull();
    });
  });

  describe('the light (QĐ-111af)', () => {
    const at = (forecastMinor: bigint, paceBasisPoints: bigint | null, month = 6) =>
      lightOf({ month, baseMinor: 300n * TR, reserveMinor: 30n * TR, forecastMinor, paceBasisPoints });

    it('Đỏ only above the base plus the reserve', () => {
      expect(at(330n * TR + 1n, 10_000n)).toBe('RED');
      expect(at(330n * TR, 10_000n)).toBe('YELLOW');
    });

    it('Vàng above the base, or when the pace is above 110 % of the schedule, not at 110 %', () => {
      expect(at(300n * TR + 1n, 10_000n)).toBe('YELLOW');
      expect(at(300n * TR, 11_000n)).toBe('GREEN');
      expect(at(300n * TR, 11_001n)).toBe('YELLOW');
    });

    it('Dưới mức from June when the forecast is under 70 % of the base, not before, not at 70 %', () => {
      expect(at(210n * TR - 1n, 5_000n, 6)).toBe('UNDER');
      expect(at(210n * TR, 5_000n, 6)).toBe('GREEN');
      expect(at(210n * TR - 1n, 5_000n, 5)).toBe('GREEN');
    });

    it('Vàng and Đỏ come before Dưới mức, and everything else is Xanh', () => {
      expect(at(200n * TR, 12_000n, 6)).toBe('YELLOW');
      expect(at(280n * TR, 9_500n, 6)).toBe('GREEN');
    });
  });

  describe('the kind of period and the day (QĐ-111ae, R-47)', () => {
    it('March, June and September are the quarterly reviews; the other months only close the month', () => {
      expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(reviewKindOf)).toEqual([
        'MONTH',
        'MONTH',
        'QUARTER',
        'MONTH',
        'MONTH',
        'QUARTER',
        'MONTH',
        'MONTH',
        'QUARTER',
        'MONTH',
        'MONTH',
        'MONTH',
      ]);
    });

    it('a month can be closed from the day after its last day, not before', () => {
      expect(reviewedMonthHasEnded(2026, 10, '2026-11-01')).toBe(true);
      expect(reviewedMonthHasEnded(2026, 10, '2026-10-31')).toBe(false);
      expect(reviewedMonthHasEnded(2026, 12, '2027-01-01')).toBe(true);
    });

    it('only March, June and September are closed (budget-review-v2 R1)', () => {
      expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter(isQuarterMonth)).toEqual([3, 6, 9]);
    });

    it('asks on the fifth working day of April, July and October for the quarter that ended, and on no other day', () => {
      const none = new Set<string>();
      // 01/10/2026 is a Thursday: working days 01, 02, 05, 06, 07, so the fifth is Wednesday 07/10.
      expect(reviewReminderFor('2026-10-07', none)).toEqual({ year: 2026, month: 9 });
      expect(reviewReminderFor('2026-10-06', none)).toBeNull();
      expect(reviewReminderFor('2026-10-08', none)).toBeNull();
      expect(reviewReminderFor('2026-04-07', none)).toEqual({ year: 2026, month: 3 });
      expect(reviewReminderFor('2026-07-07', none)).toEqual({ year: 2026, month: 6 });
    });

    it.each(['2026-02-06', '2026-05-07', '2026-11-06', '2027-01-07'])(
      'asks nothing on %s, a fifth working day after a month that closes no quarter',
      (today) => {
        expect(reviewReminderFor(today, new Set())).toBeNull();
      },
    );

    it('reads the figures of a year as of the month that ended last, of a year to come as of January and of a year gone as of December (ST-1)', () => {
      expect(asOfMonthOf(2026, '2026-10-20')).toBe(9);
      expect(asOfMonthOf(2026, '2026-01-05')).toBe(1);
      expect(asOfMonthOf(2026, '2026-02-01')).toBe(1);
      expect(asOfMonthOf(2027, '2026-10-20')).toBe(1);
      expect(asOfMonthOf(2025, '2026-01-05')).toBe(12);
    });

    it('counts a public holiday as no working day', () => {
      // 01/04/2027 is a Thursday made a holiday: working days 02, 05, 06, 07, 08, so the fifth is Thursday 08/04.
      expect(reviewReminderFor('2027-04-08', new Set(['2027-04-01']))).toEqual({ year: 2027, month: 3 });
      expect(reviewReminderFor('2027-04-07', new Set(['2027-04-01']))).toBeNull();
    });
  });
  describe('the line of the shared pool against its reserve (QĐ-104i, MG-03)', () => {
    it('is over only when the line is above the reserve of the cycle, and says nothing when the cycle has no reserve', () => {
      expect(sharedPoolOverReserve(5_000_001n, 5_000_000n)).toBe(true);
      expect(sharedPoolOverReserve(5_000_000n, 5_000_000n)).toBe(false);
      expect(sharedPoolOverReserve(-200_000n, 5_000_000n)).toBe(false);
      expect(sharedPoolOverReserve(9_000_000n, null)).toBeNull();
    });
  });
});

it('VD-13: 210 million spent exceeds entered 200 million and fits effective 230 million', () => {
  expect(sharedPoolOverReserve(210_000_000n, 200_000_000n)).toBe(true);
  expect(sharedPoolOverReserve(210_000_000n, 230_000_000n)).toBe(false);
});
