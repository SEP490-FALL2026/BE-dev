import { randomUUID } from 'node:crypto';
import { addDays } from '../../../src/core/business-date';
import { UsageRulesService } from '../../../src/modules/optimization/usage-rules/usage-rules.service';
import { VendorUsageRetentionService } from '../../../src/modules/usage/vendor-usage-retention/vendor-usage-retention.service';
import { declareSubscription } from '../../support/builders/catalog.builder';
import { pretendBusinessToday } from '../../support/pretend-today';
import { AGGREGATE_SOURCE, UsageHarness } from '../../support/vendor-usage-harness';

interface RecRow {
  group: string;
  tier: string | null;
  confidence: string | null;
  activity_status: string | null;
  inactive_days: number | null;
  last_active_date: string | null;
  evidence: { potentialSaving?: { amountAtPointMinor?: string } | null };
}

describe('G3 / G4 after vendor usage retention purge (integration, real PostgreSQL; N1)', () => {
  const h = new UsageHarness();
  let retention: VendorUsageRetentionService;
  let rules: UsageRulesService;

  beforeAll(async () => {
    await h.start();
    retention = h.ctx.app.get(VendorUsageRetentionService);
    rules = h.ctx.app.get(UsageRulesService);
  }, 300000);

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await h.stop();
  }, 120000);

  const recOf = async (employeeId: string, applicationId: string): Promise<RecRow> => {
    const { rows } = await h.ctx.sql.query<RecRow>(
      `SELECT "group", tier, confidence, activity_status, inactive_days,
              to_char(last_active_date, 'YYYY-MM-DD') AS last_active_date, evidence
         FROM ghost_seat_recommendations
        WHERE employee_id = $1 AND application_id = $2
        ORDER BY created_at DESC LIMIT 1`,
      [employeeId, applicationId],
    );
    expect(rows).toHaveLength(1);
    return rows[0];
  };

  async function addSecondWorkspace(planId: string, firstSubId: string, startDate: string) {
    const secondId = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO workspaces (id, organization_id, vendor_id, name, normalized_name,
         responsible_it_admin_employee_id, primary_owner_employee_id, updated_at)
       SELECT $1::uuid, w.organization_id, w.vendor_id, 'WS Two ' || substr($1::text, 1, 6),
         'ws two ' || substr($1::text, 1, 6), w.responsible_it_admin_employee_id, w.primary_owner_employee_id, now()
       FROM workspaces w JOIN subscriptions s ON s.workspace_id = w.id WHERE s.id = $2::uuid`,
      [secondId, firstSubId],
    );
    await h.ctx.sql.query(
      `INSERT INTO workspace_admins (workspace_id, employee_id, role)
       SELECT $1::uuid, a.employee_id, a.role FROM workspace_admins a
       JOIN subscriptions s ON s.workspace_id = a.workspace_id WHERE s.id = $2::uuid`,
      [secondId, firstSubId],
    );
    const secondSubId = await declareSubscription(h.ctx, h.it1.accessToken, {
      planId,
      workspaceId: secondId,
      kind: 'TERM',
      unitPrice: { amount: '1000000', currency: 'VND' },
      billingCycle: 'MONTHLY',
      startDate,
      purchasedQuantity: 5,
    });
    const firstWorkspaceId = (
      await h.ctx.sql.query<{ workspace_id: string }>(`SELECT workspace_id FROM subscriptions WHERE id = $1`, [
        firstSubId,
      ])
    ).rows[0].workspace_id;
    return { firstWorkspaceId, secondWorkspaceId: secondId, secondSubId };
  }

  it('VD-N1f: recommendation with 75 inactive days (last activity inside 6 months) keeps identical group, days and saving after purge', async () => {
    pretendBusinessToday(h.ctx.app, '2026-09-01');
    const appBefore = await h.usageApp();
    await h.seatsOn(appBefore.subscriptionId!, [{ code: 'N1F-LAN1', grantedOn: '2026-01-10' }]);
    const lan1 = await h.person('N1F-LAN1');
    const src1 = await h.source(appBefore.applicationId, {
      ...AGGREGATE_SOURCE,
      evidenceDirection: 'POSITIVE_AND_NEGATIVE',
    });
    // Last active 2026-06-17, report ends 2026-08-31 -> 75 covered inactive days.
    await h.confirmed(src1.id, h.report(['email', 'last_active'], [['n1f-lan1@acme.vn', '2026-06-17']]), {
      coverageFrom: '2026-01-15',
      coverageTo: '2026-08-31',
    });
    await rules.run(new Date('2026-09-01T10:00:00+07:00'));
    const before = await recOf(lan1, appBefore.applicationId);
    expect(before).toMatchObject({ group: 'G4', inactive_days: 75, tier: 'REVIEW', last_active_date: '2026-06-17' });

    const appAfter = await h.usageApp();
    await h.seatsOn(appAfter.subscriptionId!, [{ code: 'N1F-LAN2', grantedOn: '2026-01-10' }]);
    const lan2 = await h.person('N1F-LAN2');
    const src2 = await h.source(appAfter.applicationId, {
      ...AGGREGATE_SOURCE,
      evidenceDirection: 'POSITIVE_AND_NEGATIVE',
    });
    pretendBusinessToday(h.ctx.app, '2026-09-08');
    await h.confirmed(src2.id, h.report(['email', 'last_active'], [['n1f-lan2@acme.vn', '2026-06-24']]), {
      coverageFrom: '2026-01-22',
      coverageTo: '2026-09-07',
    });
    await retention.purge(new Date('2026-09-08T10:00:00+07:00'));

    await rules.run(new Date('2026-09-08T10:00:00+07:00'));
    const after = await recOf(lan2, appAfter.applicationId);

    expect(after.group).toBe(before.group);
    expect(after.inactive_days).toBe(before.inactive_days);
    expect(after.tier).toBe(before.tier);
    expect(after.evidence.potentialSaving?.amountAtPointMinor).toBe(
      before.evidence.potentialSaving?.amountAtPointMinor,
    );
  });

  it('VD-N1i: seat held since 01/2026 with last activity 10/02 stays G4 with same tier, saving, confidence and null lastActiveDate after 01/09 purge', async () => {
    pretendBusinessToday(h.ctx.app, '2026-09-15');
    const appBefore = await h.usageApp();
    await h.seatsOn(appBefore.subscriptionId!, [{ code: 'N1I-LAN1', grantedOn: '2026-01-10' }]);
    const lan1 = await h.person('N1I-LAN1');
    const src1 = await h.source(appBefore.applicationId, {
      ...AGGREGATE_SOURCE,
      evidenceDirection: 'POSITIVE_AND_NEGATIVE',
    });
    await h.confirmed(src1.id, h.report(['email', 'last_active'], [['n1i-lan1@acme.vn', '2026-02-10']]), {
      coverageFrom: '2026-01-10',
      coverageTo: '2026-09-14',
    });
    // Ended mapping before 2026-02-10 exercises contradictionsOf (must NOT become a contradiction after purge).
    await h.ctx.sql.query(
      `INSERT INTO usage_identity_mappings (organization_id, application_id, identifier_type, normalized_identifier, raw_identifier,
         employee_id, method, confidence, created_at, ended_at, ended_by_app_user_id, end_reason)
       VALUES ($1, $2, 'EMAIL', 'old-n1i-1@acme.vn', 'old-n1i-1@acme.vn', $3, 'EXACT_EMAIL', 'HIGH',
         '2026-01-15T00:00:00Z', '2026-02-05T00:00:00Z', $4, 'old alias')`,
      [h.seed.organizationId, appBefore.applicationId, lan1, h.it1.appUserId],
    );
    await rules.run(new Date('2026-09-15T10:00:00+07:00'));
    const before = await recOf(lan1, appBefore.applicationId);
    expect(before).toMatchObject({ group: 'G4', activity_status: 'INACTIVE', last_active_date: '2026-02-10' });

    pretendBusinessToday(h.ctx.app, '2026-09-22');
    const appAfter = await h.usageApp();
    await h.seatsOn(appAfter.subscriptionId!, [{ code: 'N1I-LAN2', grantedOn: '2026-01-10' }]);
    const lan2 = await h.person('N1I-LAN2');
    const src2 = await h.source(appAfter.applicationId, {
      ...AGGREGATE_SOURCE,
      evidenceDirection: 'POSITIVE_AND_NEGATIVE',
    });
    await h.confirmed(src2.id, h.report(['email', 'last_active'], [['n1i-lan2@acme.vn', '2026-02-10']]), {
      coverageFrom: '2026-01-10',
      coverageTo: '2026-09-21',
    });
    await h.ctx.sql.query(
      `INSERT INTO usage_identity_mappings (organization_id, application_id, identifier_type, normalized_identifier, raw_identifier,
         employee_id, method, confidence, created_at, ended_at, ended_by_app_user_id, end_reason)
       VALUES ($1, $2, 'EMAIL', 'old-n1i-2@acme.vn', 'old-n1i-2@acme.vn', $3, 'EXACT_EMAIL', 'HIGH',
         '2026-01-15T00:00:00Z', '2026-02-05T00:00:00Z', $4, 'old alias')`,
      [h.seed.organizationId, appAfter.applicationId, lan2, h.it1.appUserId],
    );

    const purged = await retention.purge(new Date('2026-09-22T10:00:00+07:00'));
    expect(purged.activityDays).toBeGreaterThanOrEqual(1);

    await rules.run(new Date('2026-09-22T10:00:00+07:00'));
    const after = await recOf(lan2, appAfter.applicationId);

    expect(after.group).toBe('G4');
    expect(after.activity_status).toBe('INACTIVE');
    expect(after.tier).toBe(before.tier);
    expect(after.confidence).toBe(before.confidence);
    expect(after.last_active_date).toBeNull();
    expect(after.evidence.potentialSaving?.amountAtPointMinor).toBe(
      before.evidence.potentialSaving?.amountAtPointMinor,
    );
    expect(JSON.stringify(after.evidence)).not.toMatch(/chưa từng dùng|NEVER_ACTIVE/i);
  });

  it('VD-N1n: sends USAGE_SOURCE_STALE for a source whose last report is 8 months old and for a stale workspace alongside a fresh workspace', async () => {
    const today = '2026-09-29';
    pretendBusinessToday(h.ctx.app, today);

    // Case 1: single source with last report 8 months ago.
    const app1 = await h.usageApp();
    await h.seatsOn(app1.subscriptionId!, [{ code: 'N1N-A', grantedOn: '2025-12-01' }]);
    const src1 = await h.source(app1.applicationId, {
      ...AGGREGATE_SOURCE,
      evidenceDirection: 'POSITIVE_AND_NEGATIVE',
    });
    await h.confirmed(src1.id, h.report(['email', 'last_active'], [['n1n-a@acme.vn', '2025-12-20']]), {
      coverageFrom: '2025-12-01',
      coverageTo: '2025-12-31',
    });

    // Case 2: one source, two workspaces: WS1 has a report yesterday, WS2 last had a report 8 months ago.
    const app2 = await h.usageApp();
    const {
      firstWorkspaceId: ws1,
      secondWorkspaceId: ws2,
      secondSubId,
    } = await addSecondWorkspace(app2.planId!, app2.subscriptionId!, '2025-12-01');
    await h.seatsOn(app2.subscriptionId!, [{ code: 'N1N-B1', grantedOn: '2026-01-10' }]);
    await h.seatsOn(secondSubId, [{ code: 'N1N-B2', grantedOn: '2025-12-01' }]);
    const src2 = await h.source(app2.applicationId, {
      ...AGGREGATE_SOURCE,
      evidenceDirection: 'POSITIVE_AND_NEGATIVE',
    });
    const pWs1 = await h.previewReport(
      src2.id,
      h.report(['email', 'last_active'], [['n1n-b1@acme.vn', '2026-09-27']]),
      { coverageFrom: '2026-08-01', coverageTo: '2026-09-28', workspaceId: ws1 },
    );
    await h.confirmReport(pWs1.id, pWs1.previewVersion, { notice: 'SYSTEM_SENT' }).expect(200);
    const pWs2 = await h.previewReport(
      src2.id,
      h.report(['email', 'last_active'], [['n1n-b2@acme.vn', '2025-12-20']]),
      { coverageFrom: '2025-12-01', coverageTo: '2025-12-31', workspaceId: ws2 },
    );
    await h.confirmReport(pWs2.id, pWs2.previewVersion, { notice: 'SYSTEM_SENT' }).expect(200);

    await retention.purge(new Date('2026-09-29T10:00:00+07:00'));
    await rules.run(new Date('2026-09-29T10:00:00+07:00'));

    const stale1 = await h.ctx.sql.query<{ params: Record<string, unknown> }>(
      `SELECT params FROM in_app_notifications WHERE code = 'USAGE_SOURCE_STALE' AND params->>'applicationId' = $1`,
      [app1.applicationId],
    );
    expect(stale1.rows).toHaveLength(1);

    const stale2 = await h.ctx.sql.query<{ params: Record<string, unknown> }>(
      `SELECT params FROM in_app_notifications WHERE code = 'USAGE_SOURCE_STALE' AND params->>'applicationId' = $1`,
      [app2.applicationId],
    );
    expect(stale2.rows).toHaveLength(1);
    expect(stale2.rows[0].params.workspaceName).toMatch(/^WS Two /);
  });

  it('VD-N1o: seat held since 01/2025 stays G3 ACTION when only recent 120-day reports exist for its workspace (even if another workspace has an older report)', async () => {
    const today = '2026-10-06';
    pretendBusinessToday(h.ctx.app, today);

    // Case 1: first report only covers the last 120 days, Mai is not named.
    const app1 = await h.usageApp();
    await h.seatsOn(app1.subscriptionId!, [
      { code: 'N1O-MAI1', grantedOn: '2025-01-10' },
      { code: 'N1O-OTHER1', grantedOn: '2025-01-10' },
    ]);
    const mai1Id = await h.person('N1O-MAI1');
    const src1 = await h.source(app1.applicationId, {
      ...AGGREGATE_SOURCE,
      evidenceDirection: 'POSITIVE_AND_NEGATIVE',
    });
    await h.confirmed(src1.id, h.report(['email', 'last_active'], [['n1o-other1@acme.vn', '2026-10-01']]), {
      coverageFrom: addDays(today, -120),
      coverageTo: addDays(today, -1),
    });

    // Case 2: same source, WS1 (Mai's workspace) has only 120-day report; WS2 has a report covering before cutoff.
    const app2 = await h.usageApp();
    const {
      firstWorkspaceId: ws1,
      secondWorkspaceId: ws2,
      secondSubId,
    } = await addSecondWorkspace(app2.planId!, app2.subscriptionId!, '2025-01-05');
    await h.seatsOn(app2.subscriptionId!, [
      { code: 'N1O-MAI2', grantedOn: '2025-01-10' },
      { code: 'N1O-OTHER2', grantedOn: '2025-01-10' },
    ]);
    await h.seatsOn(secondSubId, [{ code: 'N1O-WS2', grantedOn: '2025-01-10' }]);
    const mai2Id = await h.person('N1O-MAI2');
    const src2 = await h.source(app2.applicationId, {
      ...AGGREGATE_SOURCE,
      evidenceDirection: 'POSITIVE_AND_NEGATIVE',
    });
    const pWs1 = await h.previewReport(
      src2.id,
      h.report(['email', 'last_active'], [['n1o-other2@acme.vn', '2026-10-01']]),
      { coverageFrom: addDays(today, -120), coverageTo: addDays(today, -1), workspaceId: ws1 },
    );
    await h.confirmReport(pWs1.id, pWs1.previewVersion, { notice: 'SYSTEM_SENT' }).expect(200);
    const pWs2 = await h.previewReport(
      src2.id,
      h.report(['email', 'last_active'], [['n1o-ws2@acme.vn', '2026-10-01']]),
      { coverageFrom: '2025-11-01', coverageTo: addDays(today, -1), workspaceId: ws2 },
    );
    await h.confirmReport(pWs2.id, pWs2.previewVersion, { notice: 'SYSTEM_SENT' }).expect(200);

    await retention.purge(new Date('2026-10-06T10:00:00+07:00'));
    await rules.run(new Date('2026-10-06T10:00:00+07:00'));

    expect(await recOf(mai1Id, app1.applicationId)).toMatchObject({
      group: 'G3',
      tier: 'ACTION',
      activity_status: 'NEVER_ACTIVE',
    });
    expect(await recOf(mai2Id, app2.applicationId)).toMatchObject({
      group: 'G3',
      tier: 'ACTION',
      activity_status: 'NEVER_ACTIVE',
    });
  });
});
