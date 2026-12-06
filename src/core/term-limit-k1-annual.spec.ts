import { checkTermMonths, k1NextBillingOn, k1PaidThroughOn, k1RemainingBillingStart } from './term-limit';

describe('W3-17: K1 annual term fixed 12m, contract end boundary, and rolling cycle helpers', () => {
  it.each([
    ['K1 annual permanent 12m -> allowed', 12, 12, false, null, '2026-11-05', undefined, null],
    ['K1 annual exact boundary 04/11/2027 -> allowed', 12, 12, true, '2027-11-04', '2026-11-05', undefined, null],
    [
      'K1 annual 1 day short 03/11/2027 -> K1_ANNUAL_CONTRACT_TOO_SHORT',
      12,
      12,
      true,
      '2027-11-03',
      '2026-11-05',
      undefined,
      'K1_ANNUAL_CONTRACT_TOO_SHORT',
    ],
    [
      'K1 annual contract 31/03/2027 -> K1_ANNUAL_CONTRACT_TOO_SHORT',
      12,
      12,
      true,
      '2027-03-31',
      '2026-11-05',
      undefined,
      'K1_ANNUAL_CONTRACT_TOO_SHORT',
    ],
    [
      'K1 annual contract ended before start -> TERM_CONTRACT_ENDED',
      12,
      12,
      true,
      '2026-10-31',
      '2026-11-05',
      undefined,
      'TERM_CONTRACT_ENDED',
    ],
    [
      'K1 annual with 6 months -> K1_ANNUAL_TERM_FIXED',
      12,
      6,
      false,
      null,
      '2026-11-05',
      undefined,
      'K1_ANNUAL_TERM_FIXED',
    ],
    [
      'K1 annual with 9 months -> K1_ANNUAL_TERM_FIXED',
      12,
      9,
      false,
      null,
      '2026-11-05',
      undefined,
      'K1_ANNUAL_TERM_FIXED',
    ],
    [
      'K1 annual with long-term null -> K1_ANNUAL_TERM_FIXED',
      12,
      null,
      false,
      null,
      '2026-11-05',
      undefined,
      'K1_ANNUAL_TERM_FIXED',
    ],
    [
      'K1 annual transfer replacement on 20/03/2027 ending 04/11/2027 -> allowed when contract ends 04/11/2027',
      12,
      12,
      true,
      '2027-11-04',
      '2027-03-20',
      '2027-11-04',
      null,
    ],
    ['K1 monthly allows 12 months', 1, 12, false, null, '2026-11-05', undefined, null],
    ['K1 monthly allows 9 months within its 12-month limit', 1, 9, false, null, '2026-11-05', undefined, null],
    [
      'K1 monthly refuses 13 months beyond its 12-month limit',
      1,
      13,
      false,
      null,
      '2026-11-05',
      undefined,
      'TERM_MONTHS_OUT_OF_RANGE',
    ],
  ] as const)(
    '%s',
    (
      _label,
      referenceCommitmentMonths,
      termMonths,
      fixedTermPerson,
      contractEndDate,
      termStart,
      requiredEndDate,
      expected,
    ) => {
      expect(
        checkTermMonths({
          kind: 'K1',
          referenceCommitmentMonths,
          termMonths,
          fixedTermPerson,
          contractEndKnown: contractEndDate !== null,
          contractEndDate,
          termStart,
          requiredEndDate,
        }),
      ).toBe(expected);
    },
  );

  it('computes K1 paidThroughOn, nextBillingOn, and remainingBillingStart accurately', () => {
    expect(k1PaidThroughOn('2026-11-05', '2027-03-20', 12)).toBe('2027-11-04');
    expect(k1PaidThroughOn('2026-11-05', '2027-11-04', 12)).toBe('2027-11-04');
    expect(k1PaidThroughOn('2026-11-05', '2027-11-05', 12)).toBe('2028-11-04');

    expect(k1NextBillingOn('2026-11-05', '2027-03-20')).toBe('2027-04-05');
    expect(k1NextBillingOn('2026-11-05', '2027-04-05')).toBe('2027-04-05');

    expect(k1RemainingBillingStart('2026-11-05', '2027-03-20')).toBe('2027-04-05');
    expect(k1RemainingBillingStart('2026-11-05', '2027-03-05')).toBe('2027-04-05');
  });
});
