import type { DemoFixture, DemoPersonnelEvent } from './demo-fixture.types';

/**
 * The people whose access is blocked from the day the seed runs: the one who leaves suddenly, and every departure in `personnel` recorded with no last
 * working day (`BLOCK_NOW`, `QĐ-110b`). They cannot sign in once their record exists, so a step that signs in as each demo account leaves them alone
 * and the Requests they sent are read as the head (`readAs`) and come before the record.
 */
export function blockedToday(fixture: Pick<DemoFixture, 'abruptDeparture' | 'personnel'>): Set<string> {
  const events: DemoPersonnelEvent[] = [fixture.abruptDeparture, ...fixture.personnel];

  return new Set(
    events
      .filter((event) => event.kind === 'OFFBOARDING' && event.lastDayInWorkingDays === undefined)
      .map((event) => event.employee),
  );
}
