import { hireDateCorrectionProblem } from './hire-date-correction.policy';

describe('hireDateCorrectionProblem (SPEC S12)', () => {
  const base = {
    current: '2026-12-16',
    next: '2026-12-15',
    today: '2026-12-31',
    firstPlacedOn: '2026-12-16',
    contractEndDate: null,
  };

  it('returns null when a past hire date moves on or before today, first placement, and contract end', () => {
    expect(hireDateCorrectionProblem(base)).toBeNull();
    expect(hireDateCorrectionProblem({ ...base, current: '2026-12-31', next: '2026-12-16' })).toBeNull();
    expect(hireDateCorrectionProblem({ ...base, firstPlacedOn: null, next: '2026-12-31' })).toBeNull();
    expect(hireDateCorrectionProblem({ ...base, contractEndDate: '2026-12-15' })).toBeNull();
  });

  it('refuses in exact SPEC S12 order: NOT_PASSED -> IN_FUTURE -> AFTER_PLACEMENT -> CONTRACT_END_BEFORE_HIRE', () => {
    expect(
      hireDateCorrectionProblem({
        current: '2027-01-10',
        next: '2027-01-15',
        today: '2026-12-31',
        firstPlacedOn: '2026-12-16',
        contractEndDate: '2026-12-10',
      }),
    ).toBe('HIRE_DATE_NOT_PASSED');

    expect(
      hireDateCorrectionProblem({
        ...base,
        next: '2027-01-02',
        firstPlacedOn: '2026-12-16',
        contractEndDate: '2026-12-10',
      }),
    ).toBe('HIRE_DATE_IN_FUTURE');

    expect(
      hireDateCorrectionProblem({
        ...base,
        next: '2026-12-17',
        firstPlacedOn: '2026-12-16',
        contractEndDate: '2026-12-10',
      }),
    ).toBe('HIRE_DATE_AFTER_PLACEMENT');

    expect(
      hireDateCorrectionProblem({
        ...base,
        next: '2026-12-15',
        firstPlacedOn: '2026-12-20',
        contractEndDate: '2026-12-14',
      }),
    ).toBe('CONTRACT_END_BEFORE_HIRE');
  });
});
