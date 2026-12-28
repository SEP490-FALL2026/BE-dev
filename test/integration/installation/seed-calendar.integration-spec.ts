import { SHARED_DEMO_V5 } from '../../../src/cli/seed/fixture/shared-demo-v5';
import { seedCalendarHarness } from '../../support/seed-calendar-harness';
import { R52_STATES, requestStatesWithoutR52, SHARED_DEMO_V5_REQUEST_STATES } from '../../support/seed-demo-v5-states';

describe('ops:seed at the edges of the year (integration, real API and PostgreSQL, controlled date)', () => {
  const h = seedCalendarHarness('2026-12-01T03:00:00Z');
  const { at, run, refusalOf } = h;

  beforeAll(h.start, 300000);
  afterAll(h.close);

  async function businessRows(): Promise<Record<string, number>> {
    const { rows } = await h.ctx.sql.query<{ table_name: string }>(
      `SELECT table_name FROM information_schema.tables
        WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
          AND table_name NOT IN ('_prisma_migrations', 'auth_sessions', 'refresh_tokens', 'login_throttles', 'audit_events')`,
    );
    const counts: Record<string, number> = {};
    for (const { table_name: table } of rows) {
      counts[table] = Number((await h.ctx.sql.query<{ n: string }>(`SELECT count(*) AS n FROM "${table}"`)).rows[0].n);
    }
    return counts;
  }

  async function requestStates(): Promise<Record<string, string>> {
    const { rows } = await h.ctx.sql.query<{ marker: string; state: string }>(
      `SELECT substring(r.business_reason from '^\\[W8-([RG][0-9]+)\\]') AS marker, r.state::text AS state
         FROM access_requests r
        WHERE r.state <> 'DRAFT' AND r.business_reason ~ '^\\[W8-[RG][0-9]'`,
    );
    return Object.fromEntries(rows.map((row) => [row.marker, row.state]));
  }

  it('lets plan read December without changing business rows', async () => {
    at('2026-12-01T03:00:00Z');
    const before = await businessRows();
    expect(refusalOf(await run('plan'))).toBe('not refused');
    expect(await businessRows()).toEqual(before);
  }, 300000);

  it('applies in December with next-year budgets and every scenario reaches its state', async () => {
    at('2026-12-01T03:00:00Z');
    const outcome = await run('apply');

    expect(refusalOf(outcome)).toBe('not refused');
    const budgets = await h.ctx.sql.query<{ year: number; n: number }>(
      'SELECT year, count(*)::int AS n FROM budget_versions GROUP BY year ORDER BY year',
    );
    // Shared demo v6: every department with a Cost Center holds an approved version of 2026 and a next-year (2027) version across DRAFT/SENT/CHANGES_REQUESTED.
    expect(budgets.rows).toEqual([
      { year: 2026, n: SHARED_DEMO_V5.budgets.length },
      { year: 2027, n: SHARED_DEMO_V5.nextYear.length },
    ]);
    // The seed opened the two cycles and locked for good both (the deadline moved to the day before the seed, so Finance can send a version the same day); there is no third.
    const cycles = await h.ctx.sql.query<{ year: number; opened: boolean; deadline: string }>(
      `SELECT year, opened_at IS NOT NULL AS opened, to_char(submission_deadline, 'YYYY-MM-DD') AS deadline
         FROM budget_cycles ORDER BY year`,
    );
    expect(cycles.rows).toEqual([
      { year: 2026, opened: true, deadline: '2026-11-30' },
      { year: 2027, opened: true, deadline: '2026-11-30' },
    ]);

    // The Requests of the person who leaves suddenly (R48 to R50) are closed by IT in the second moment of the seed.
    const states = requestStatesWithoutR52(await requestStates());
    expect(states.rest).toEqual(SHARED_DEMO_V5_REQUEST_STATES);
    expect(R52_STATES).toContain(states.r52);
  }, 600000);

  it('runs again after midnight (the next business day): nothing to change, exit 2, nothing written (PLAN §2 item 9)', async () => {
    // The first apply was at 10:00 on 01/12 (Ho Chi Minh); this one is 17:00 on 01/12 UTC = 00:00 on 02/12 there, the first minute of the next business day.
    at('2026-12-01T17:00:00Z');
    const before = await businessRows();
    const outcome = await run('apply');

    expect(refusalOf(outcome)).toBe('not refused');
    const report = 'refused' in outcome ? null : outcome.report;
    expect({
      exitCode: report?.exitCode,
      notPresent: report?.steps.filter((step) => step.status !== 'present'),
    }).toEqual({ exitCode: 2, notPresent: [] });
    expect(await businessRows()).toEqual(before);
    const states = requestStatesWithoutR52(await requestStates());
    expect(states.rest).toEqual(SHARED_DEMO_V5_REQUEST_STATES);
    expect(R52_STATES).toContain(states.r52);
  }, 600000);

  it('refuses plan and apply once the year has turned, writing nothing', async () => {
    at('2027-01-04T03:00:00Z');
    const before = await businessRows();

    for (const mode of ['plan', 'apply'] as const) {
      expect(refusalOf(await run(mode))).toMatch(/applied in 2026.*this is 2027/);
    }
    expect(await businessRows()).toEqual(before);
  }, 300000);
});
