import { mayTakeRightsAway } from '../offboarding.policy';

describe('when the IT Admin may take company rights away', () => {
  const days = ['2026-12-04', '2026-12-05', '2026-12-06'] as const;
  const lastWorkingDay = days[1];

  it.each([
    ['HANDING_OVER', 'WITH_LAST_DAY', [false, true, true]],
    ['HANDING_OVER', 'BLOCK_NOW', [false, true, true]],
    ['LEFT', 'WITH_LAST_DAY', [true, true, true]],
    ['LEFT', 'BLOCK_NOW', [true, true, true]],
    ['CANCELLED', 'WITH_LAST_DAY', [false, false, false]],
    ['CANCELLED', 'BLOCK_NOW', [false, false, false]],
  ] as const)('checks the days around the last day for %s / %s', (state, accessBlockMode, expected) => {
    const blockedFrom = accessBlockMode === 'WITH_LAST_DAY' ? days[2] : lastWorkingDay;

    expect(
      days.map((today) => mayTakeRightsAway({ state, accessBlockMode, lastWorkingDay }, { blockedFrom }, today)),
    ).toEqual(expected);
  });
});
