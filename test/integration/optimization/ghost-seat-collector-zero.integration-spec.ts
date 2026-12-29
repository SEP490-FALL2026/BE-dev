import { UsageRulesService } from '../../../src/modules/optimization/usage-rules/usage-rules.service';
import { pretendBusinessToday } from '../../support/pretend-today';
import { UsageHarness } from '../../support/vendor-usage-harness';

const h = new UsageHarness();

describe('collector 0-response days during weekly G3/G4 pass (integration, real PostgreSQL)', () => {
  beforeAll(async () => {
    await h.start();
  }, 300000);

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await h.stop();
  }, 120000);

  it('VD-20(b): seat with only 0-response collector days and absent from vendor report produces a G3 recommendation', async () => {
    const today = '2026-12-15';
    pretendBusinessToday(h.ctx.app, today);
    const { applicationId, subscriptionId } = await h.usageApp();
    await h.seatsOn(subscriptionId!, [
      { code: 'Z0-E', grantedOn: '2026-09-01' },
      { code: 'Z0-OTHER', grantedOn: '2026-09-01' },
    ]);
    const personE = await h.person('Z0-E');
    const source = await h.source(applicationId, { evidenceDirection: 'POSITIVE_AND_NEGATIVE' });
    await h.confirmed(source.id, h.report(['email', 'last_active'], [['z0-other@acme.vn', '2026-12-10']]), {
      coverageFrom: '2026-09-01',
      coverageTo: '2026-12-14',
    });

    const machine = await h.registrationOf(personE, today);
    await h.collectorUsage(
      machine,
      applicationId,
      Array.from({ length: 10 }, (_, idx) => ({
        date: `2026-12-${String(idx + 1).padStart(2, '0')}`,
        responses: 0,
        coverage: 'COVERED' as const,
      })),
    );

    await h.ctx.app.get(UsageRulesService).run(new Date(`${today}T08:00:00.000Z`));

    const { rows } = await h.ctx.sql.query<{ group: string; state: string; activity_status: string }>(
      `SELECT "group"::text, state::text, activity_status::text
         FROM ghost_seat_recommendations
        WHERE employee_id = $1 AND application_id = $2`,
      [personE, applicationId],
    );
    expect(rows).toEqual([{ group: 'G3', state: 'OPEN', activity_status: 'NEVER_ACTIVE' }]);
  });
});
