import {
  firstChargedDayOf,
  judgeYearStart,
  yearStartAmountOf,
  yearStartMonthsOf,
  type YearStartPrice,
  type YearStartSeat,
} from './year-start-commitments.policy';

const vndAt = (monthlyMinor: bigint): YearStartPrice => ({
  kind: 'RECURRING',
  unitPrice: { amountMinor: monthlyMinor, currency: 'VND' },
  monthlyPriceMinor: monthlyMinor,
  billingCycle: 'MONTHLY',
});
const MONTHLY: YearStartPrice = vndAt(20000n);
const seat = (patch: Partial<YearStartSeat> = {}): YearStartSeat => ({
  expectedEndDate: null,
  validUntil: null,
  departmentId: null,
  termLimited: false,
  savedMinor: null,
  approvalPrice: null,
  ...patch,
});
const amount = (seats: readonly YearStartSeat[], price: YearStartPrice | null = MONTHLY) =>
  yearStartAmountOf({ year: 2027, seats, price });

describe('K2 renewals at year start', () => {
  it.each([
    [1_800_000n, '2027-04-15', '2027-02-01'],
    [2_400_000n, '2027-04-15', '2027-01-16'],
    [null, '2027-01-25', '2027-01-26'],
  ] as const)(
    'recovers the first priced day from saved amount %s and end %s',
    (nextYearAmountMinor, expectedEndDate, from) => {
      expect(
        firstChargedDayOf(
          { expectedEndDate, amountMonths: 0, nextYearAmountMinor, monthlyPriceMinor: 600_000n },
          '2027-01-15',
        ),
      ).toBe(from);
    },
  );

  it.each([null, 1_800_000n])('commits only February through April when the kept amount is %s', (savedMinor) => {
    const renewed = seat({ expectedEndDate: '2027-04-15', termLimited: true, countsFrom: '2027-02-01', savedMinor });

    expect(amount([renewed], vndAt(600_000n))).toMatchObject({ status: 'PRICED', amountMinor: 1_800_000n });
    expect(yearStartMonthsOf({ year: 2027, seats: [renewed] })).toEqual([
      { month: '2027-02-01', seatCount: 1 },
      { month: '2027-03-01', seatCount: 1 },
      { month: '2027-04-01', seatCount: 1 },
    ]);
  });

  it('skips the renewal when its first charged day is after the term ends', () => {
    const renewed = seat({ expectedEndDate: '2027-01-25', termLimited: true, countsFrom: '2027-01-26' });
    const facts = { year: 2027, seats: [renewed], price: vndAt(600_000n), costCenterId: 'center' };

    expect(judgeYearStart(facts)).toEqual({ status: 'NOTHING' });
    expect(yearStartMonthsOf(facts)).toEqual([]);
  });
});
