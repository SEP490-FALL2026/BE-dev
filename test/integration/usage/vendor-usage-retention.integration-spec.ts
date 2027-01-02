import request from 'supertest';
import { addDays } from '../../../src/core/business-date';
import { VendorUsageRetentionService } from '../../../src/modules/usage/vendor-usage-retention/vendor-usage-retention.service';
import { pretendBusinessToday } from '../../support/pretend-today';
import { EVENT_SOURCE, UsageHarness } from '../../support/vendor-usage-harness';

describe('vendor usage retention & coverage cutoff (integration, real PostgreSQL; N1)', () => {
  const h = new UsageHarness();
  let retention: VendorUsageRetentionService;

  beforeAll(async () => {
    await h.start();
    retention = h.ctx.app.get(VendorUsageRetentionService);
  }, 300000);

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await h.stop();
  }, 120000);

  const audits = () =>
    h.ctx.sql.query<{ actor_kind: string; after: Record<string, unknown> }>(
      `SELECT actor_kind, after FROM audit_events WHERE action = 'VENDOR_USAGE.PURGED' ORDER BY occurred_at, id`,
    );

  const markLeft = async (employeeId: string, effectiveOn: string, terminated = true) => {
    if (terminated) {
      await h.ctx.sql.query(`UPDATE employees SET status = 'TERMINATED' WHERE id = $1`, [employeeId]);
    }
    await h.ctx.sql.query(
      `INSERT INTO organization_change_announcements (id, organization_id, kind, subject_id, effective_on)
       VALUES (gen_random_uuid(), $1, 'EMPLOYEE_LEFT', $2, $3::date)`,
      [h.seed.organizationId, employeeId, effectiveOn],
    );
  };

  const countDays = async (applicationId: string, email?: string): Promise<number> =>
    Number(
      (
        await h.ctx.sql.query<{ c: string }>(
          email
            ? `SELECT count(*) AS c FROM usage_activity_days WHERE application_id = $1 AND normalized_identifier = $2`
            : `SELECT count(*) AS c FROM usage_activity_days WHERE application_id = $1`,
          email ? [applicationId, email] : [applicationId],
        )
      ).rows[0].c,
    );

  const countImportRows = async (importId: string): Promise<number> =>
    Number(
      (
        await h.ctx.sql.query<{ c: string }>(`SELECT count(*) AS c FROM usage_import_rows WHERE import_id = $1`, [
          importId,
        ])
      ).rows[0].c,
    );

  it('VD-N1a & VD-N1h: purges usage_activity_days strictly before 6-month cutoff (02/03), keeps newer days, audits once, and rerun is a no-op', async () => {
    pretendBusinessToday(h.ctx.app, '2026-09-02');
    const { applicationId, subscriptionId } = await h.usageApp();
    await h.seatsOn(subscriptionId!, [{ code: 'N1A-LAN', grantedOn: '2026-01-10' }]);
    const source = await h.source(applicationId, EVENT_SOURCE);
    const { import: imp } = await h.confirmed(
      source.id,
      h.report(
        ['email', 'day', 'event'],
        [
          ['n1a-lan@acme.vn', '2026-03-01', 'open'],
          ['n1a-lan@acme.vn', '2026-03-05', 'open'],
        ],
      ),
      { coverageFrom: '2026-03-01', coverageTo: '2026-09-01' },
    );
    const auditsBefore = (await audits()).rowCount ?? 0;

    const first = await retention.purge(new Date('2026-09-02T10:00:00+07:00'));
    expect(first).toEqual({ activityDays: 1, importRows: 0 });
    expect((await h.days(imp.id)).map((d) => d.activity_date)).toEqual(['2026-03-05']);
    const afterFirst = (await audits()).rows;
    expect(afterFirst).toHaveLength(auditsBefore + 1);
    expect(afterFirst[afterFirst.length - 1]).toEqual({
      actor_kind: 'SYSTEM',
      after: { activityDays: 1, importRows: 0, before: '2026-03-02' },
    });

    // VD-N1h: running twice in a row deletes 0 and adds no audit row.
    const second = await retention.purge(new Date('2026-09-02T11:00:00+07:00'));
    expect(second).toEqual({ activityDays: 0, importRows: 0 });
    expect((await audits()).rowCount).toBe(auditsBefore + 1);
  });

  it('VD-N1b: keeps all 400 activity days of a leaver on day +29 (29/10) and purges all 400 on day +30 (30/10)', async () => {
    await h.ctx.sql.query(`DELETE FROM usage_activity_days WHERE organization_id = $1`, [h.seed.organizationId]);
    await h.ctx.sql.query(`DELETE FROM usage_import_rows`);
    pretendBusinessToday(h.ctx.app, '2026-10-29');
    const { applicationId, subscriptionId } = await h.usageApp();
    await h.seatsOn(subscriptionId!, [{ code: 'N1B-LAN', grantedOn: '2026-01-10' }]);
    const lanId = await h.person('N1B-LAN');
    const source = await h.source(applicationId, EVENT_SOURCE);
    const lines: string[][] = [];
    for (let i = 0; i < 150; i += 1) {
      lines.push(['n1b-lan@acme.vn', addDays('2026-05-01', i), 'open']);
    }
    const { import: imp1 } = await h.confirmed(source.id, h.report(['email', 'day', 'event'], lines), {
      coverageFrom: '2026-05-01',
      coverageTo: '2026-09-29',
    });
    // Add 250 additional PASSIVE/AUTH_ONLY days starting 2026-04-30 so total is exactly 400 rows from 30/04 onwards.
    for (let i = 0; i < 250; i += 1) {
      const eventClass = i < 150 ? 'PASSIVE' : 'AUTH_ONLY';
      const day = addDays('2026-04-30', i % 150);
      await h.ctx.sql.query(
        `INSERT INTO usage_activity_days (id, organization_id, source_id, import_id, application_id, identifier_type,
          normalized_identifier, activity_date, event_class, basis)
         VALUES (gen_random_uuid(), $1, $2, $3, $4, 'EMAIL', 'n1b-lan@acme.vn', $5::date, $6::"UsageEventClass", 'ACTIVE_DATE')`,
        [h.seed.organizationId, source.id, imp1.id, applicationId, day, eventClass],
      );
    }
    expect(await countDays(applicationId, 'n1b-lan@acme.vn')).toBe(400);
    await markLeft(lanId, '2026-09-30', true);

    // 29/10: day +29 -> all 400 kept.
    await expect(retention.purge(new Date('2026-10-29T10:00:00+07:00'))).resolves.toEqual({
      activityDays: 0,
      importRows: 0,
    });
    expect(await countDays(applicationId, 'n1b-lan@acme.vn')).toBe(400);

    // 30/10: day +30 -> all 400 deleted, audit records 400.
    const auditsBefore = (await audits()).rowCount ?? 0;
    const res = await retention.purge(new Date('2026-10-30T10:00:00+07:00'));
    expect(res.activityDays).toBe(400);
    expect(await countDays(applicationId, 'n1b-lan@acme.vn')).toBe(0);
    const auditRows = (await audits()).rows;
    expect(auditRows.length).toBeGreaterThan(auditsBefore);
    expect(auditRows[auditRows.length - 1].after).toMatchObject({
      activityDays: 400,
      before: '2026-09-30',
      reason: 'HOLDER_LEFT',
    });
  });

  it('VD-N1c: keeps activity days when leaver email has an active mapping to another active employee', async () => {
    pretendBusinessToday(h.ctx.app, '2026-10-30');
    const { applicationId, subscriptionId } = await h.usageApp();
    await h.seatsOn(subscriptionId!, [
      { code: 'N1C-LAN', grantedOn: '2026-01-10' },
      { code: 'N1C-MINH', grantedOn: '2026-01-10' },
    ]);
    const lanId = await h.person('N1C-LAN');
    const minhId = await h.person('N1C-MINH');
    const source = await h.source(applicationId, EVENT_SOURCE);
    await h.confirmed(source.id, h.report(['email', 'day', 'event'], [['n1c-lan@acme.vn', '2026-08-15', 'open']]), {
      coverageFrom: '2026-08-01',
      coverageTo: '2026-09-30',
    });
    // End Lan's mapping and remap the same email to active Minh.
    await h.ctx.sql.query(
      `UPDATE usage_identity_mappings SET ended_at = '2026-10-05T00:00:00Z', ended_by_app_user_id = $3, end_reason = 'Reassigned'
        WHERE application_id = $1 AND normalized_identifier = 'n1c-lan@acme.vn' AND employee_id = $2`,
      [applicationId, lanId, h.it1.appUserId],
    );
    await h.ctx.sql.query(
      `INSERT INTO usage_identity_mappings (organization_id, application_id, identifier_type, normalized_identifier, raw_identifier, employee_id, method, confidence, confirmed_by_app_user_id)
       VALUES ($1, $2, 'EMAIL', 'n1c-lan@acme.vn', 'n1c-lan@acme.vn', $3, 'MANUAL', 'HIGH', $4)`,
      [h.seed.organizationId, applicationId, minhId, h.it1.appUserId],
    );
    await markLeft(lanId, '2026-09-30', true);

    await retention.purge(new Date('2026-10-30T10:00:00+07:00'));
    expect(await countDays(applicationId, 'n1c-lan@acme.vn')).toBe(1);
  });

  it('VD-N1d: does not purge when employee left and then cancelled offboarding (status ACTIVE)', async () => {
    pretendBusinessToday(h.ctx.app, '2026-10-31');
    const { applicationId, subscriptionId } = await h.usageApp();
    await h.seatsOn(subscriptionId!, [{ code: 'N1D-LAN', grantedOn: '2026-01-10' }]);
    const lanId = await h.person('N1D-LAN');
    const source = await h.source(applicationId, EVENT_SOURCE);
    await h.confirmed(source.id, h.report(['email', 'day', 'event'], [['n1d-lan@acme.vn', '2026-08-10', 'open']]), {
      coverageFrom: '2026-08-01',
      coverageTo: '2026-09-30',
    });
    // Announcement exists with effective_on = 2026-09-30, but employee status is ACTIVE after handover cancellation.
    await markLeft(lanId, '2026-09-30', false);

    await retention.purge(new Date('2026-10-31T10:00:00+07:00'));
    expect(await countDays(applicationId, 'n1d-lan@acme.vn')).toBe(1);
  });

  it('VD-N1e: usage overview returns NO_DATA for Feb, PARTIAL for Mar, and HAS_DATA from Apr after purge on 02/09', async () => {
    pretendBusinessToday(h.ctx.app, '2026-09-02');
    const { applicationId, subscriptionId } = await h.usageApp();
    await h.seatsOn(subscriptionId!, [{ code: 'N1E-LAN', grantedOn: '2026-01-10' }]);
    const source = await h.source(applicationId, EVENT_SOURCE);
    await h.confirmed(
      source.id,
      h.report(
        ['email', 'day', 'event'],
        [
          ['n1e-lan@acme.vn', '2026-02-15', 'open'],
          ['n1e-lan@acme.vn', '2026-04-10', 'open'],
        ],
      ),
      { coverageFrom: '2026-02-01', coverageTo: '2026-08-31' },
    );
    await retention.purge(new Date('2026-09-02T10:00:00+07:00'));

    const res = await request(h.server())
      .get('/api/v1/usage-overview')
      .query({
        from: '2026-02-01',
        to: '2026-08-31',
        granularity: 'MONTH',
        groupBy: 'APPLICATION',
        applicationId,
        pageSize: 20,
      })
      .set(h.as(h.it1))
      .expect(200);
    const items = h.dataOf<{
      items: Array<{ period: { start: string }; status: string; coveredDays: number; activeDays: number }>;
    }>(res).items;
    const byMonth = new Map(items.map((item) => [item.period.start.slice(0, 7), item]));

    expect(byMonth.get('2026-02')).toMatchObject({ status: 'NO_DATA', coveredDays: 0, activeDays: 0 });
    expect(byMonth.get('2026-03')).toMatchObject({ status: 'PARTIAL', coveredDays: 30 });
    expect(byMonth.get('2026-04')).toMatchObject({ status: 'HAS_DATA', coveredDays: 30, activeDays: 1 });
    expect(byMonth.get('2026-08')).toMatchObject({ status: 'HAS_DATA', coveredDays: 31 });
  });

  it('VD-N1j: active PREVIEW of an old January report uploaded on 02/09 survives purge and confirms all 300 rows', async () => {
    pretendBusinessToday(h.ctx.app, '2026-09-02');
    const { applicationId } = await h.usageApp();
    const source = await h.source(applicationId, EVENT_SOURCE);
    const lines = Array.from({ length: 300 }, (_, i) => [`user${i}@external.test`, '2026-01-15', 'open']);
    const preview = await h.previewReport(source.id, h.report(['email', 'day', 'event'], lines), {
      coverageFrom: '2026-01-01',
      coverageTo: '2026-01-31',
    });
    expect(await countImportRows(preview.id)).toBe(300);

    // Purge runs while PREVIEW is still valid (not expired by >= 1 day).
    await retention.purge(new Date('2026-09-02T10:00:00+07:00'));
    expect(await countImportRows(preview.id)).toBe(300);

    const confirmed = await h.confirmReport(preview.id, preview.previewVersion, { notice: 'SYSTEM_SENT' }).expect(200);
    const imp = h.dataOf<{ import: { status: string; summary: { totalRows: number } } }>(confirmed).import;
    expect(imp.status).toBe('COMPLETED');
    expect(imp.summary.totalRows).toBe(300);
  });

  it('VD-N1k: employee past leaverCutoff shows NO_DATA on list and detail for July, keeping hasSeat and empty vendorSources', async () => {
    pretendBusinessToday(h.ctx.app, '2026-10-30');
    const { applicationId, subscriptionId } = await h.usageApp();
    await h.seatsOn(subscriptionId!, [{ code: 'N1K-LAN', grantedOn: '2026-01-10' }]);
    const lanId = await h.person('N1K-LAN');
    const source = await h.source(applicationId, EVENT_SOURCE);
    await h.confirmed(source.id, h.report(['email', 'day', 'event'], [['n1k-lan@acme.vn', '2026-07-10', 'open']]), {
      coverageFrom: '2026-07-01',
      coverageTo: '2026-07-31',
    });
    await markLeft(lanId, '2026-09-30', true);
    await retention.purge(new Date('2026-10-30T10:00:00+07:00'));

    const listRes = await request(h.server())
      .get(`/api/v1/employees/${lanId}/usage-software`)
      .query({ from: '2026-07-01', to: '2026-07-31' })
      .set(h.as(h.it1))
      .expect(200);
    const listData = h.dataOf<{
      items: Array<{
        application: { id: string };
        hasSeat: boolean;
        status: string;
        activeDays: number;
        coveredDays: number;
        updatedAt: string | null;
      }>;
    }>(listRes);
    const line = listData.items.find((item) => item.application.id === applicationId);
    expect(line).toMatchObject({
      hasSeat: true,
      status: 'NO_DATA',
      activeDays: 0,
      coveredDays: 0,
      updatedAt: null,
    });

    const detailRes = await request(h.server())
      .get(`/api/v1/employees/${lanId}/usage-software/${applicationId}`)
      .query({ from: '2026-07-01', to: '2026-07-31' })
      .set(h.as(h.it1))
      .expect(200);
    const detail = h.dataOf<{
      hasSeat: boolean;
      status: string;
      activeDays: number;
      coveredDays: number;
      updatedAt: string | null;
      vendorSources: unknown[];
      collector: unknown;
    }>(detailRes);
    expect(detail).toMatchObject({
      hasSeat: true,
      status: 'NO_DATA',
      activeDays: 0,
      coveredDays: 0,
      updatedAt: null,
      vendorSources: [],
      collector: null,
    });
  });

  it('VD-N1l: purges all rows of old Jan import and only Lan rows of Aug import while keeping Minh rows and both usage_imports headers', async () => {
    pretendBusinessToday(h.ctx.app, '2026-10-30');
    const { applicationId, subscriptionId } = await h.usageApp();
    await h.seatsOn(subscriptionId!, [
      { code: 'N1L-LAN', grantedOn: '2026-01-05' },
      { code: 'N1L-MINH', grantedOn: '2026-01-05' },
    ]);
    const lanId = await h.person('N1L-LAN');
    const source = await h.source(applicationId, EVENT_SOURCE);
    const { import: janImport } = await h.confirmed(
      source.id,
      h.report(
        ['email', 'day', 'event'],
        [
          ['n1l-lan@acme.vn', '2026-01-10', 'open'],
          ['n1l-minh@acme.vn', '2026-01-11', 'open'],
          ['n1l-minh@acme.vn', '2026-01-12', 'open'],
        ],
      ),
      { coverageFrom: '2026-01-01', coverageTo: '2026-01-31' },
    );
    const { import: augImport } = await h.confirmed(
      source.id,
      h.report(
        ['email', 'day', 'event'],
        [
          ['n1l-lan@acme.vn', '2026-08-10', 'open'],
          ['n1l-minh@acme.vn', '2026-08-11', 'open'],
        ],
      ),
      { coverageFrom: '2026-08-01', coverageTo: '2026-08-31' },
    );
    await markLeft(lanId, '2026-09-30', true);

    await retention.purge(new Date('2026-10-30T10:00:00+07:00'));

    expect(await countImportRows(janImport.id)).toBe(0);
    const augRows = await h.ctx.sql.query<{ identifier_normalized: string }>(
      `SELECT identifier_normalized FROM usage_import_rows WHERE import_id = $1`,
      [augImport.id],
    );
    expect(augRows.rows).toEqual([{ identifier_normalized: 'n1l-minh@acme.vn' }]);
    const headers = await h.ctx.sql.query<{ id: string; summary: Record<string, unknown> }>(
      `SELECT id, summary FROM usage_imports WHERE id = ANY($1::uuid[])`,
      [[janImport.id, augImport.id]],
    );
    expect(headers.rows).toHaveLength(2);
    for (const row of headers.rows) expect(row.summary).toHaveProperty('totalRows');
  });

  it('VD-N1m: purges days of a leaver whose mapping was ended and not reassigned', async () => {
    pretendBusinessToday(h.ctx.app, '2026-10-30');
    const { applicationId, subscriptionId } = await h.usageApp();
    await h.seatsOn(subscriptionId!, [{ code: 'N1M-LAN', grantedOn: '2026-01-10' }]);
    const lanId = await h.person('N1M-LAN');
    const source = await h.source(applicationId, EVENT_SOURCE);
    await h.confirmed(source.id, h.report(['email', 'day', 'event'], [['n1m-lan@acme.vn', '2026-08-20', 'open']]), {
      coverageFrom: '2026-08-01',
      coverageTo: '2026-09-30',
    });
    await h.ctx.sql.query(
      `UPDATE usage_identity_mappings SET ended_at = '2026-10-05T00:00:00Z', ended_by_app_user_id = $3, end_reason = 'Unmapped'
        WHERE application_id = $1 AND normalized_identifier = 'n1m-lan@acme.vn' AND employee_id = $2`,
      [applicationId, lanId, h.it1.appUserId],
    );
    await markLeft(lanId, '2026-09-30', true);

    await retention.purge(new Date('2026-10-30T10:00:00+07:00'));
    expect(await countDays(applicationId, 'n1m-lan@acme.vn')).toBe(0);
  });

  it('VD-N1p: for ended mapping of a leaver reused without remapping, purges only up to last working day and keeps October days and rows', async () => {
    pretendBusinessToday(h.ctx.app, '2026-10-30');
    const { applicationId, subscriptionId } = await h.usageApp();
    await h.seatsOn(subscriptionId!, [{ code: 'N1P-LAN', account: 'n1p-design@acme.vn', grantedOn: '2026-01-10' }]);
    const lanId = await h.person('N1P-LAN');
    const source = await h.source(applicationId, EVENT_SOURCE);
    const { import: sepImport } = await h.confirmed(
      source.id,
      h.report(['email', 'day', 'event'], [['n1p-design@acme.vn', '2026-09-15', 'open']]),
      { coverageFrom: '2026-09-01', coverageTo: '2026-09-30' },
    );
    await h.ctx.sql.query(
      `UPDATE usage_identity_mappings SET ended_at = '2026-10-05T00:00:00Z', ended_by_app_user_id = $3, end_reason = 'Shared mailbox reused'
        WHERE application_id = $1 AND normalized_identifier = 'n1p-design@acme.vn' AND employee_id = $2`,
      [applicationId, lanId, h.it1.appUserId],
    );
    const { import: octImport } = await h.confirmed(
      source.id,
      h.report(['email', 'day', 'event'], [['n1p-design@acme.vn', '2026-10-12', 'open']]),
      { coverageFrom: '2026-10-01', coverageTo: '2026-10-25' },
    );
    await markLeft(lanId, '2026-09-30', true);

    await retention.purge(new Date('2026-10-30T10:00:00+07:00'));

    const remainingDays = await h.ctx.sql.query<{ d: string }>(
      `SELECT to_char(activity_date, 'YYYY-MM-DD') AS d FROM usage_activity_days
        WHERE application_id = $1 AND normalized_identifier = 'n1p-design@acme.vn'`,
      [applicationId],
    );
    expect(remainingDays.rows).toEqual([{ d: '2026-10-12' }]);
    expect(await countImportRows(sepImport.id)).toBe(0);
    expect(await countImportRows(octImport.id)).toBe(1);
  });

  it('VD-N1r: usage-overview filtered by purged leaver returns NO_DATA while active colleague in same department returns HAS_DATA 31 days', async () => {
    pretendBusinessToday(h.ctx.app, '2026-10-30');
    const { applicationId, subscriptionId } = await h.usageApp();
    await h.seatsOn(subscriptionId!, [
      { code: 'N1R-LAN', grantedOn: '2026-01-10' },
      { code: 'N1R-MINH', grantedOn: '2026-01-10' },
    ]);
    const lanId = await h.person('N1R-LAN');
    const minhId = await h.person('N1R-MINH');
    const source = await h.source(applicationId, EVENT_SOURCE);
    await h.confirmed(
      source.id,
      h.report(
        ['email', 'day', 'event'],
        [
          ['n1r-lan@acme.vn', '2026-07-10', 'open'],
          ['n1r-minh@acme.vn', '2026-07-12', 'open'],
        ],
      ),
      { coverageFrom: '2026-07-01', coverageTo: '2026-07-31' },
    );
    await markLeft(lanId, '2026-09-30', true);
    await retention.purge(new Date('2026-10-30T10:00:00+07:00'));

    const queryFor = (employeeId: string) =>
      request(h.server())
        .get('/api/v1/usage-overview')
        .query({
          employeeId,
          applicationId,
          from: '2026-07-01',
          to: '2026-07-31',
          granularity: 'MONTH',
          groupBy: 'APPLICATION',
        })
        .set(h.as(h.it1))
        .expect(200);

    type Point = { status: string; coveredDays: number; activeDays: number; updatedAt: string | null };
    const lanItems = h.dataOf<{ items: Point[] }>(await queryFor(lanId)).items;
    expect(lanItems).toHaveLength(1);
    expect(lanItems[0]).toMatchObject({ status: 'NO_DATA', coveredDays: 0, activeDays: 0, updatedAt: null });

    const minhItems = h.dataOf<{ items: Point[] }>(await queryFor(minhId)).items;
    expect(minhItems).toHaveLength(1);
    expect(minhItems[0]).toMatchObject({ status: 'HAS_DATA', coveredDays: 31, activeDays: 1 });
  });

  it('VD-N1w: leaver with active unended mapping purges only up to left_on (including window starting before left_on) and keeps October days and rows', async () => {
    pretendBusinessToday(h.ctx.app, '2026-10-30');
    const { applicationId, subscriptionId } = await h.usageApp();
    await h.seatsOn(subscriptionId!, [{ code: 'N1W-LAN', account: 'n1w-design@acme.vn', grantedOn: '2026-01-10' }]);
    const lanId = await h.person('N1W-LAN');
    const source = await h.source(applicationId, EVENT_SOURCE);
    const { import: sepImport } = await h.confirmed(
      source.id,
      h.report(['email', 'day', 'event'], [['n1w-design@acme.vn', '2026-09-20', 'open']]),
      { coverageFrom: '2026-09-01', coverageTo: '2026-09-30' },
    );
    const { import: octImport } = await h.confirmed(
      source.id,
      h.report(
        ['email', 'day', 'event'],
        [
          ['n1w-design@acme.vn', '2026-10-12', 'open'],
          ['n1w-design@acme.vn', '2026-10-15', 'open'],
        ],
      ),
      { coverageFrom: '2026-10-01', coverageTo: '2026-10-25' },
    );
    await h.ctx.sql.query(
      `INSERT INTO usage_activity_days (id, organization_id, source_id, import_id, application_id, identifier_type,
         normalized_identifier, activity_date, window_from, event_class, basis)
       VALUES (gen_random_uuid(), $1, $2, $3, $4, 'EMAIL', 'n1w-design@acme.vn', '2026-10-05'::date, '2026-09-25'::date,
         'PASSIVE'::"UsageEventClass", 'ACTIVE_IN_WINDOW'::"UsageActivityBasis")`,
      [h.seed.organizationId, source.id, octImport.id, applicationId],
    );
    await markLeft(lanId, '2026-09-30', true);

    await retention.purge(new Date('2026-10-30T10:00:00+07:00'));

    const remaining = await h.ctx.sql.query<{ d: string }>(
      `SELECT to_char(activity_date, 'YYYY-MM-DD') AS d FROM usage_activity_days
        WHERE application_id = $1 AND normalized_identifier = 'n1w-design@acme.vn'
        ORDER BY activity_date`,
      [applicationId],
    );
    expect(remaining.rows).toEqual([{ d: '2026-10-12' }, { d: '2026-10-15' }]);
    expect(await countImportRows(sepImport.id)).toBe(0);
    expect(await countImportRows(octImport.id)).toBe(2);
  });

  it('VD-N1x (vendor batching): purges 5,001 expired activity days in two batches with two VENDOR_USAGE.PURGED audit rows', async () => {
    pretendBusinessToday(h.ctx.app, '2026-12-02');
    await retention.purge(new Date('2026-12-02T09:00:00+07:00'));
    const { applicationId } = await h.usageApp();
    const source = await h.source(applicationId, EVENT_SOURCE);
    const { import: imp } = await h.confirmed(
      source.id,
      h.report(['email', 'day', 'event'], [['n1x-seed@acme.vn', '2026-08-01', 'open']]),
      { coverageFrom: '2026-08-01', coverageTo: '2026-08-31' },
    );
    await h.ctx.sql.query(
      `INSERT INTO usage_activity_days (id, organization_id, source_id, import_id, application_id, identifier_type,
         normalized_identifier, activity_date, event_class, basis)
       SELECT gen_random_uuid(), $1, $2, $3, $4, 'EMAIL', 'n1x-' || g || '@acme.vn', '2026-01-10'::date,
              'VALUE'::"UsageEventClass", 'ACTIVE_DATE'::"UsageActivityBasis"
         FROM generate_series(1, 5001) AS g`,
      [h.seed.organizationId, source.id, imp.id, applicationId],
    );
    const auditsBefore = (await audits()).rowCount ?? 0;

    const res = await retention.purge(new Date('2026-12-02T10:00:00+07:00'));
    expect(res).toEqual({ activityDays: 5001, importRows: 0 });
    const newAudits = (await audits()).rows.slice(auditsBefore);
    expect(newAudits).toHaveLength(2);
    expect(newAudits.map((row) => row.after.activityDays)).toEqual([5000, 1]);
  });

  it('A12: enforces 6-month cutoff in detail sourceCoverage and purges CANCELLED, expired PREVIEW (>=1d), and superseded activity days', async () => {
    pretendBusinessToday(h.ctx.app, '2026-09-02');
    const { applicationId, subscriptionId } = await h.usageApp();
    await h.seatsOn(subscriptionId!, [{ code: 'A12-LAN', grantedOn: '2026-01-10' }]);
    const lanId = await h.person('A12-LAN');
    const source = await h.source(applicationId, EVENT_SOURCE);

    // (a) sourceCoverage cutoff: report covers Feb..Mar; on 02/09 cutoff is 02/03 -> Feb NO_DATA, Mar PARTIAL 30 days.
    await h.confirmed(source.id, h.report(['email', 'day', 'event'], [['a12-lan@acme.vn', '2026-03-10', 'open']]), {
      coverageFrom: '2026-02-01',
      coverageTo: '2026-03-31',
    });
    type Detail = { vendorSources: Array<{ status: string; coveredDays: number }> };
    const febDetail = h.dataOf<Detail>(
      await request(h.server())
        .get(`/api/v1/employees/${lanId}/usage-software/${applicationId}`)
        .query({ from: '2026-02-01', to: '2026-02-28' })
        .set(h.as(h.it1))
        .expect(200),
    );
    expect(febDetail.vendorSources[0]).toMatchObject({ status: 'NO_DATA', coveredDays: 0 });
    const marDetail = h.dataOf<Detail>(
      await request(h.server())
        .get(`/api/v1/employees/${lanId}/usage-software/${applicationId}`)
        .query({ from: '2026-03-01', to: '2026-03-31' })
        .set(h.as(h.it1))
        .expect(200),
    );
    expect(marDetail.vendorSources[0]).toMatchObject({ status: 'PARTIAL', coveredDays: 30 });

    // (b) CANCELLED, expired PREVIEW (>=1d vs <1d), and superseded_by_import_id activity days.
    const oldBytes = (email: string) => h.report(['email', 'day', 'event'], [[email, '2026-01-15', 'open']]);
    const pCancelled = await h.previewReport(source.id, oldBytes('a12-c@acme.vn'), {
      coverageFrom: '2026-01-01',
      coverageTo: '2026-01-31',
    });
    await h.ctx.sql.query(
      `UPDATE usage_imports SET status = 'CANCELLED', cancelled_at = '2026-09-01T10:00:00+07:00' WHERE id = $1`,
      [pCancelled.id],
    );
    const pExpiredOld = await h.previewReport(source.id, oldBytes('a12-e1@acme.vn'), {
      coverageFrom: '2026-01-01',
      coverageTo: '2026-01-31',
    });
    await h.ctx.sql.query(`UPDATE usage_imports SET expires_at = '2026-09-01T09:00:00+07:00' WHERE id = $1`, [
      pExpiredOld.id,
    ]);
    const pExpiredRecent = await h.previewReport(source.id, oldBytes('a12-e2@acme.vn'), {
      coverageFrom: '2026-01-01',
      coverageTo: '2026-01-31',
    });
    await h.ctx.sql.query(`UPDATE usage_imports SET expires_at = '2026-09-02T05:00:00+07:00' WHERE id = $1`, [
      pExpiredRecent.id,
    ]);
    const { import: supOld } = await h.confirmed(source.id, oldBytes('a12-sup@acme.vn'), {
      coverageFrom: '2026-01-01',
      coverageTo: '2026-01-31',
    });
    const { import: supNew } = await h.confirmed(source.id, oldBytes('a12-sup@acme.vn'), {
      coverageFrom: '2026-01-01',
      coverageTo: '2026-01-31',
    });
    await h.ctx.sql.query(
      `UPDATE usage_activity_days SET superseded_by_import_id = $2 WHERE import_id = $1 AND superseded_by_import_id IS NULL`,
      [supOld.id, supNew.id],
    );

    await retention.purge(new Date('2026-09-02T10:00:00+07:00'));

    expect(await countImportRows(pCancelled.id)).toBe(0);
    expect(await countImportRows(pExpiredOld.id)).toBe(0);
    expect(await countImportRows(pExpiredRecent.id)).toBe(1);
    expect(await countDays(applicationId, 'a12-sup@acme.vn')).toBe(0);
  });

  it('VD-N1z (D02-23): preserves work-email usage and import rows of an active employee (or <30d leaver) even when mistakenly mapped to a purged leaver', async () => {
    pretendBusinessToday(h.ctx.app, '2026-10-30');
    const { applicationId, subscriptionId } = await h.usageApp();
    await h.seatsOn(subscriptionId!, [
      { code: 'N1Z-LAN', grantedOn: '2026-01-10' },
      { code: 'N1Z-KHOA', grantedOn: '2026-01-10' },
      { code: 'N1Z-KHOA2', grantedOn: '2026-01-10' },
    ]);
    const lanId = await h.person('N1Z-LAN');
    const khoa2Id = await h.person('N1Z-KHOA2');
    const source = await h.source(applicationId, EVENT_SOURCE);

    const { import: imp } = await h.confirmed(
      source.id,
      h.report(
        ['email', 'day', 'event'],
        [
          ['n1z-khoa@acme.vn', '2026-08-20', 'open'],
          ['n1z-khoa2@acme.vn', '2026-08-20', 'open'],
          ['n1z-lan@acme.vn', '2026-08-21', 'open'],
        ],
      ),
      { coverageFrom: '2026-08-01', coverageTo: '2026-08-31' },
    );

    // Replace Khoa's & Khoa2's mappings with mistaken ended mappings pointing to Lan (not remapped).
    await h.ctx.sql.query(
      `DELETE FROM usage_identity_mappings
        WHERE application_id = $1 AND normalized_identifier IN ('n1z-khoa@acme.vn', 'n1z-khoa2@acme.vn')`,
      [applicationId],
    );
    await h.ctx.sql.query(
      `INSERT INTO usage_identity_mappings (id, organization_id, application_id, identifier_type, normalized_identifier,
        raw_identifier, employee_id, method, confidence, confirmed_by_app_user_id, ended_at, ended_by_app_user_id, end_reason)
       VALUES
         (gen_random_uuid(), $1, $2, 'EMAIL', 'n1z-khoa@acme.vn', 'n1z-khoa@acme.vn', $3, 'MANUAL', 'HIGH', $4, '2026-09-10T10:00:00+07:00', $4, 'Mistake'),
         (gen_random_uuid(), $1, $2, 'EMAIL', 'n1z-khoa2@acme.vn', 'n1z-khoa2@acme.vn', $3, 'MANUAL', 'HIGH', $4, '2026-09-10T10:00:00+07:00', $4, 'Mistake')`,
      [h.seed.organizationId, applicationId, lanId, h.it1.appUserId],
    );

    await markLeft(lanId, '2026-09-30');
    // Case 2: Khoa2 left 20/10 (<30d on 30/10), so not in leaver purge list yet.
    await markLeft(khoa2Id, '2026-10-20');

    await retention.purge(new Date('2026-10-30T10:00:00+07:00'));

    expect(await countDays(applicationId, 'n1z-khoa@acme.vn')).toBe(1);
    expect(await countDays(applicationId, 'n1z-khoa2@acme.vn')).toBe(1);
    expect(await countDays(applicationId, 'n1z-lan@acme.vn')).toBe(0);
    const { rows: keptRows } = await h.ctx.sql.query<{ identifier_normalized: string }>(
      `SELECT identifier_normalized FROM usage_import_rows WHERE import_id = $1 ORDER BY identifier_normalized`,
      [imp.id],
    );
    expect(keptRows.map((r) => r.identifier_normalized)).toEqual(['n1z-khoa2@acme.vn', 'n1z-khoa@acme.vn']);
  });

  it('VD-N1ac: keeps rows of an active unexpired PREVIEW import belonging to a purged leaver', async () => {
    pretendBusinessToday(h.ctx.app, '2026-10-30');
    const { applicationId, subscriptionId } = await h.usageApp();
    await h.seatsOn(subscriptionId!, [{ code: 'N1AC-LAN', grantedOn: '2026-01-10' }]);
    const lanId = await h.person('N1AC-LAN');
    const source = await h.source(applicationId, EVENT_SOURCE);
    await h.confirmed(source.id, h.report(['email', 'day', 'event'], [['n1ac-lan@acme.vn', '2026-08-10', 'open']]), {
      coverageFrom: '2026-08-01',
      coverageTo: '2026-08-31',
    });
    const preview = await h.previewReport(
      source.id,
      h.report(['email', 'day', 'event'], [['n1ac-lan@acme.vn', '2026-09-15', 'open']]),
      { coverageFrom: '2026-09-01', coverageTo: '2026-09-25' },
    );
    await h.ctx.sql.query(`UPDATE usage_imports SET expires_at = '2026-11-05T10:00:00+07:00' WHERE id = $1`, [
      preview.id,
    ]);
    await markLeft(lanId, '2026-09-30');

    await retention.purge(new Date('2026-10-30T10:00:00+07:00'));

    expect(await countImportRows(preview.id)).toBe(1);
  });

  it('VD-N1ad: picks the latest ended mapping (active Minh ended 05/10 over departed Lan ended 01/08) and keeps day 20/09', async () => {
    pretendBusinessToday(h.ctx.app, '2026-10-30');
    const { applicationId, subscriptionId } = await h.usageApp();
    await h.seatsOn(subscriptionId!, [
      { code: 'N1AD-LAN', grantedOn: '2026-01-10' },
      { code: 'N1AD-MINH', grantedOn: '2026-01-10' },
    ]);
    const lanId = await h.person('N1AD-LAN');
    const minhId = await h.person('N1AD-MINH');
    const source = await h.source(applicationId, EVENT_SOURCE);

    await h.ctx.sql.query(
      `INSERT INTO usage_identity_mappings (id, organization_id, application_id, identifier_type, normalized_identifier,
        raw_identifier, employee_id, method, confidence, confirmed_by_app_user_id, created_at, ended_at, ended_by_app_user_id, end_reason)
       VALUES
         (gen_random_uuid(), $1, $2, 'EMAIL', 'design-n1ad@co.vn', 'design-n1ad@co.vn', $3, 'MANUAL', 'HIGH', $5, '2026-01-10T10:00:00+07:00', '2026-08-01T10:00:00+07:00', $5, 'Reassigned'),
         (gen_random_uuid(), $1, $2, 'EMAIL', 'design-n1ad@co.vn', 'design-n1ad@co.vn', $4, 'MANUAL', 'HIGH', $5, '2026-08-02T10:00:00+07:00', '2026-10-05T10:00:00+07:00', $5, 'Ended')`,
      [h.seed.organizationId, applicationId, lanId, minhId, h.it1.appUserId],
    );
    await h.confirmed(source.id, h.report(['email', 'day', 'event'], [['design-n1ad@co.vn', '2026-09-20', 'open']]), {
      coverageFrom: '2026-09-01',
      coverageTo: '2026-09-30',
    });
    await markLeft(lanId, '2026-09-30');

    await retention.purge(new Date('2026-10-30T10:00:00+07:00'));

    expect(await countDays(applicationId, 'design-n1ad@co.vn')).toBe(1);
  });
});
