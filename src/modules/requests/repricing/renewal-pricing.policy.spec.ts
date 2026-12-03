import { requestAmountOf, type PricingInput } from '../access-request/pricing.policy';

const SEAT = { amountMinor: 2000n, currency: 'USD' }; // 20.00 per seat per month

const input = (patch: Partial<PricingInput> = {}): PricingInput => ({
  kind: 'RECURRING',
  unitPrice: SEAT,
  billingCycle: 'MONTHLY',
  beneficiaries: 1,
  checkDate: '2026-11-10',
  endDate: null,
  ...patch,
});

describe('K2 renewal boundary pricing', () => {
  it.each([
    ['2027-02-25', '2027-04-01', '2027-06-15', 3, 1_800_000n, null],
    ['2027-02-25', '2027-03-02', '2027-06-01', 4, 2_400_000n, null],
    ['2026-12-20', '2027-02-01', '2027-04-15', 0, 0n, 1_800_000n],
    ['2026-12-15', '2027-01-01', '2027-03-30', 0, 0n, 1_800_000n],
    ['2027-02-25', '2027-04-01', '2027-03-25', 0, 0n, null],
    ['2026-12-10', '2027-01-01', '2026-12-25', 0, 0n, null],
    ['2026-12-20', '2027-02-01', null, 0, 0n, 7_200_000n],
  ] as const)(
    'prices a renewal on %s from %s through %s at %s month(s)',
    (checkDate, from, endDate, months, amountMinor, nextYearAmountMinor) => {
      expect(
        requestAmountOf(
          input({
            provisioningType: 'K2',
            unitPrice: { amountMinor: 600_000n, currency: 'VND' },
            monthlyPriceMinor: 600_000n,
            checkDate,
            from,
            endDate,
          }),
        ),
      ).toMatchObject({
        status: 'PRICED',
        amount: { amountMinor, currency: 'VND' },
        months,
        nextYearAmount: nextYearAmountMinor === null ? null : { amountMinor: nextYearAmountMinor, currency: 'VND' },
      });
    },
  );
});
