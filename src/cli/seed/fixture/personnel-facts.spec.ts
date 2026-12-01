import { blockedToday } from './personnel-facts';
import { SHARED_DEMO_V5 } from './shared-demo-v5';

describe('the people blocked from the day of the seed', () => {
  const abrupt = { kind: 'OFFBOARDING', employee: 'NV-A' } as const;

  it('holds the sudden departure and every departure with no last working day', () => {
    const blocked = blockedToday({
      abruptDeparture: abrupt,
      personnel: [
        { kind: 'OFFBOARDING', employee: 'NV-B' },
        { kind: 'OFFBOARDING', employee: 'NV-C', lastDayInWorkingDays: 3 },
        { kind: 'LONG_LEAVE', employee: 'NV-D', returnInDays: 5 },
        { kind: 'TRANSFER', employee: 'NV-E', toDepartment: 'ENG', effectiveInDays: 1 },
      ],
    });

    expect([...blocked].sort()).toEqual(['NV-A', 'NV-B']);
  });

  it('is the sudden departure alone while the fixture has no other departure that blocks today', () => {
    expect([...blockedToday({ abruptDeparture: abrupt, personnel: [] })]).toEqual(['NV-A']);
  });

  it('holds only people the fixture declares', () => {
    const codes = new Set(SHARED_DEMO_V5.people.map((person) => person.code));

    for (const code of blockedToday(SHARED_DEMO_V5)) expect(codes.has(code)).toBe(true);
  });
});
