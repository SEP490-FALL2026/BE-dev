import request from 'supertest';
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

  it('requires a fresh preview after the source changes how its rows are interpreted', async () => {
    const { applicationId } = await h.usageApp();
    const source = await h.source(applicationId, {
      template: { columns: { identifier: 'Email', activityAmount: 'Tokens' } },
      capabilities: { memberList: false, lastActivity: false, eventDetail: false },
    });
    const preview = await h.previewReport(source.id, h.report(['Email', 'Tokens'], [['active@acme.vn', '120']]), {
      coverageFrom: '2026-06-01',
      coverageTo: '2026-06-30',
    });
    expect(preview.summary).not.toHaveProperty('rowMeaning');

    await request(h.server())
      .patch(`/api/v1/usage-sources/${source.id}`)
      .set(h.as(h.it1))
      .send({
        template: { columns: { identifier: 'Email', lastActivityDate: 'Date' } },
        capabilities: { memberList: false, lastActivity: true, eventDetail: false },
      })
      .expect(200);
    const refused = await h.confirmReport(preview.id, preview.previewVersion, { notice: 'SYSTEM_SENT' }).expect(409);
    expect(refused.body).toMatchObject({ error: { code: 'USAGE_IMPORT.PREVIEW_STALE' } });
    expect(await h.days(preview.id)).toEqual([]);
  });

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
    if (subscriptionId === null) throw new Error('Expected a subscription for the leaderboard application');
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

  it('shows a leaderboard window separately from dated activity', async () => {
    const { applicationId, subscriptionId } = await h.usageApp();
    if (subscriptionId === null) throw new Error('Expected a subscription for the leaderboard application');
    await h.seatsOn(subscriptionId, [{ code: 'WINDOWVIEW' }]);
    const employeeId = await h.person('WINDOWVIEW');
    const source = await h.source(applicationId, {
      template: { columns: { identifier: 'Email', activityAmount: 'Tokens' } },
      capabilities: { memberList: false, lastActivity: false, eventDetail: false },
    });
    const dates = { from: '2026-06-01', to: '2026-06-30' };
    await h.confirmed(source.id, h.report(['Email', 'Tokens'], [['windowview@acme.vn', '120']]), {
      coverageFrom: dates.from,
      coverageTo: dates.to,
    });

    const result = await request(h.server())
      .get(`/api/v1/employees/${employeeId}/usage-software/${applicationId}`)
      .query(dates)
      .set(h.as(h.it1))
      .expect(200);
    expect(h.dataOf(result)).toMatchObject({
      activeDays: 0,
      activeWindows: [dates],
      lastActiveWindow: dates,
      vendorSources: [{ sourceId: source.id, rowMeaning: 'ACTIVE_IN_WINDOW', activeDates: [], activeDays: 0 }],
    });
  });

  it('requires the right roster at preview and checks its state again at confirmation', async () => {
    const { applicationId } = await h.usageApp();
    const members = await h.source(applicationId, {
      template: { columns: { identifier: 'Email' } },
      capabilities: { memberList: true, lastActivity: false, eventDetail: false },
    });
    const leaderboard = await h.source(applicationId, {
      template: { columns: { identifier: 'Email', activityAmount: 'Tokens' } },
      capabilities: { memberList: false, lastActivity: false, eventDetail: false },
      evidenceDirection: 'POSITIVE_AND_NEGATIVE',
    });
    const coverage = { coverageFrom: '2026-06-01', coverageTo: '2026-06-30' };
    const rosterBytes = h.report(['Email'], [['active@acme.vn']]);
    const roster = (await h.confirmed(members.id, rosterBytes, coverage)).import;
    const leaderboardBytes = h.report(['Email', 'Tokens'], [['active@acme.vn', '120']]);
    const upload = (sourceId: string, bytes: Buffer, rosterId: string, to = coverage.coverageTo) =>
      request(h.server())
        .post('/api/v1/usage-imports')
        .set(h.as(h.it1))
        .field('sourceId', sourceId)
        .field('rosterImportId', rosterId)
        .field('coverageFrom', coverage.coverageFrom)
        .field('coverageTo', to)
        .attach('file', bytes, 'report.csv');

    const missing = await h.uploadReport(leaderboard.id, leaderboardBytes, coverage).expect(422);
    expect(h.codeOf(missing)).toBe('USAGE_IMPORT.ROSTER_REQUIRED');

    const disallowed = await upload(members.id, rosterBytes, roster.id).expect(422);
    expect(h.codeOf(disallowed)).toBe('USAGE_IMPORT.ROSTER_NOT_ALLOWED');

    const dateMismatch = await upload(leaderboard.id, leaderboardBytes, roster.id, '2026-07-01').expect(422);
    expect(h.codeOf(dateMismatch)).toBe('USAGE_IMPORT.ROSTER_INVALID');
    expect(h.detailsOf(dateMismatch)).toEqual({ reason: 'DATE_MISMATCH' });

    const accepted = await upload(leaderboard.id, leaderboardBytes, roster.id).expect(201);
    const windowImport = h.dataOf<{ id: string; previewVersion: number; rosterImportId: string }>(accepted);
    expect(windowImport.rosterImportId).toBe(roster.id);

    await h.ctx.sql.query(
      `UPDATE usage_imports SET status = 'CANCELLED', cancelled_at = now(), result = NULL,
              confirm_key = NULL, confirmed_at = NULL, confirmed_by_app_user_id = NULL, notice_at = NULL, notice_mode = NULL
        WHERE id = $1`,
      [roster.id],
    );
    const cancelled = await h.confirmReport(windowImport.id, windowImport.previewVersion).expect(422);
    expect(h.codeOf(cancelled)).toBe('USAGE_IMPORT.ROSTER_INVALID');
    expect(h.detailsOf(cancelled)).toEqual({ reason: 'NOT_COMPLETED' });
    expect(await h.days(windowImport.id)).toEqual([]);
  });
});
