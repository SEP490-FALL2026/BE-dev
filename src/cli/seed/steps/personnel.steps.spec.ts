import type { DemoRunContext } from '../demo-run.types';
import { SHARED_DEMO_V5 } from '../fixture/shared-demo-v5';
import { eventSpec, nonWorkingDatesAhead } from './personnel.steps';

/** The last working day of a departure with notice counts over the days the system knows nobody works (AC-Y2-11). */
describe('the last working day of a departure with notice', () => {
  // 2026-12-02 is a Wednesday: three working days on are Thursday 3, Friday 4 and Monday 7.
  const ctx = {
    fixture: SHARED_DEMO_V5,
    today: '2026-12-02',
    superAdminEmail: 'sa@example.test',
  } as unknown as DemoRunContext;
  const leaving = { kind: 'OFFBOARDING', employee: 'NV-ITA3', lastDayInWorkingDays: 3 } as const;
  const lastDayOf = (nonWorking: ReadonlySet<string>) =>
    eventSpec(ctx, leaving, 'employee-id', nonWorking).body.lastWorkingDay;

  it('is the third working day over the weekend when no holiday is declared', () => {
    expect(lastDayOf(new Set())).toBe('2026-12-07');
  });

  it('moves by exactly one working day when a holiday is declared inside the span', () => {
    expect(lastDayOf(new Set(['2026-12-03']))).toBe('2026-12-08');
  });

  it('is not moved by a holiday after the last day', () => {
    expect(lastDayOf(new Set(['2026-12-10']))).toBe('2026-12-07');
  });

  it('reads the holidays of the next 60 days through the list of the system, every page', async () => {
    const calls: string[] = [];
    const api = {
      call: jest.fn((_email: string, _method: string, path: string) => {
        calls.push(path);
        return Promise.resolve({
          items: [{ date: '2026-12-03', reason: 'x' }],
          pagination: { page: 1, pageSize: 100, totalItems: 1, totalPages: 1 },
        });
      }),
    };

    const dates = await nonWorkingDatesAhead({ ...ctx, api } as unknown as DemoRunContext);

    expect([...dates]).toEqual(['2026-12-03']);
    expect(calls[0]).toContain('/non-working-dates?from=2026-12-02&to=2027-01-31');
  });

  it('gives a sudden departure its record for today whatever the holidays are', () => {
    const body = eventSpec(ctx, { kind: 'OFFBOARDING', employee: 'NV-ENG4' }, 'id', new Set(['2026-12-02'])).body;

    expect(body).toMatchObject({ lastWorkingDay: '2026-12-02', accessBlockMode: 'BLOCK_NOW' });
  });
});
