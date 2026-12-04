import { pretendBusinessToday } from '../../support/pretend-today';
import { UsageHarness } from '../../support/vendor-usage-harness';

const h = new UsageHarness();

describe('confirmation of leaderboard activity windows', () => {
  beforeAll(async () => h.start(), 180000);
  beforeEach(() => {
    pretendBusinessToday(h.ctx.app, '2026-09-02');
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });
  afterAll(async () => h.stop());

  it('supersedes fully contained activity windows and preserves partially overlapping ones', async () => {
    const { applicationId } = await h.usageApp();
    const source = await h.source(applicationId, {
      template: { columns: { identifier: 'Email', activityAmount: 'Tokens' } },
      capabilities: { memberList: false, lastActivity: false, eventDetail: false },
    });
    const bytes = h.report(['Email', 'Tokens'], [['active@acme.vn', '120']]);
    const confirm = async (coverageFrom: string, coverageTo: string) =>
      (await h.confirmed(source.id, bytes, { coverageFrom, coverageTo })).import.id;

    const first = await confirm('2026-06-01', '2026-06-30');
    const repeated = await confirm('2026-06-01', '2026-06-30');
    const partial = await confirm('2026-06-20', '2026-07-20');
    const containing = await confirm('2026-05-25', '2026-07-01');

    const result = await h.ctx.sql.query<{
      import_id: string;
      window_from: string;
      superseded_by_import_id: string | null;
    }>(
      `SELECT import_id, window_from::text, superseded_by_import_id
         FROM usage_activity_days WHERE source_id = $1 AND basis = 'ACTIVE_IN_WINDOW'`,
      [source.id],
    );
    expect(
      Object.fromEntries(result.rows.map((row) => [row.import_id, [row.window_from, row.superseded_by_import_id]])),
    ).toEqual({
      [first]: ['2026-06-01', repeated],
      [repeated]: ['2026-06-01', containing],
      [partial]: ['2026-06-20', null],
      [containing]: ['2026-05-25', null],
    });
  });

  it('opens a finding spanning the window only for the matched person with no overlapping seat', async () => {
    const { applicationId, subscriptionId } = await h.usageApp();
    await h.person('NOWINDOWSEAT');
    await h.seatsOn(subscriptionId, [{ code: 'WINDOWSEAT', grantedOn: '2026-06-15' }]);
    const source = await h.source(applicationId, {
      template: { columns: { identifier: 'Email', activityAmount: 'Tokens' } },
      capabilities: { memberList: false, lastActivity: false, eventDetail: false },
    });
    const bytes = h.report(
      ['Email', 'Tokens'],
      [
        ['nowindowseat@acme.vn', '120'],
        ['windowseat@acme.vn', '120'],
      ],
    );
    const { import: completed } = await h.confirmed(source.id, bytes, {
      coverageFrom: '2026-06-01',
      coverageTo: '2026-06-30',
    });

    const findings = await h.ctx.sql.query<{ first: string; last: string }>(
      `SELECT first_activity_date::text AS first, last_activity_date::text AS last
         FROM usage_no_assignment_findings WHERE last_import_id = $1`,
      [completed.id],
    );
    expect(findings.rows).toEqual([{ first: '2026-06-01', last: '2026-06-30' }]);
  });
});
