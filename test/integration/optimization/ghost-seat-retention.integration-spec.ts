import { randomUUID } from 'node:crypto';
import { addDays } from '../../../src/core/business-date';
import { UsageRulesService } from '../../../src/modules/optimization/usage-rules/usage-rules.service';
import { VendorUsageRetentionService } from '../../../src/modules/usage/vendor-usage-retention/vendor-usage-retention.service';
import { declareSubscription } from '../../support/builders/catalog.builder';
import { pretendBusinessToday } from '../../support/pretend-today';
import { AGGREGATE_SOURCE, EVENT_SOURCE, UsageHarness } from '../../support/vendor-usage-harness';

interface RecRow {
  id: string;
  group: string;
  state: string;
  close_reason: string | null;
  tier: string | null;
  confidence: string | null;
  activity_status: string | null;
  inactive_days: number | null;
  last_active_date: string | null;
  activity_after_decision_on: string | null;
  evidence: {
    potentialSaving?: { amountAtPointMinor?: string } | null;
    confidence?: { level?: string; reasons?: string[] };
  };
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

  let manualRunSeq = 0;
  const runNowAt = (day: string) => {
    manualRunSeq += 1;
    const sec = String(manualRunSeq).padStart(2, '0');
    return rules.runNow(new Date(`${day}T10:00:${sec}+07:00`));
  };

  const recOf = async (employeeId: string, applicationId: string): Promise<RecRow> => {
    const { rows } = await h.ctx.sql.query<RecRow>(
      `SELECT id, "group", state::text, close_reason::text, tier, confidence, activity_status, inactive_days,
              to_char(last_active_date, 'YYYY-MM-DD') AS last_active_date,
              to_char(activity_after_decision_on, 'YYYY-MM-DD') AS activity_after_decision_on, evidence
         FROM ghost_seat_recommendations
        WHERE employee_id = $1 AND application_id = $2
        ORDER BY created_at DESC, id DESC LIMIT 1`,
      [employeeId, applicationId],
    );
    expect(rows).toHaveLength(1);
    return rows[0];
  };

  const closeRec = async (id: string, closedAt: string) => {
    await h.ctx.sql.query(
      `UPDATE ghost_seat_recommendations
          SET state = 'CLOSED', close_reason = 'OUT_OF_SCOPE', closed_at = $2::timestamptz
        WHERE id = $1`,
      [id, closedAt],
    );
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

  it('VD-N1f: same person with 75 inactive days (last activity inside 6 months) keeps identical group, days and saving before and after purge', async () => {
    pretendBusinessToday(h.ctx.app, '2026-09-01');
    const app = await h.usageApp();
    await h.seatsOn(app.subscriptionId!, [{ code: 'N1F-LAN', grantedOn: '2026-01-10' }]);
    const lan = await h.person('N1F-LAN');
    const src = await h.source(app.applicationId, {
      ...EVENT_SOURCE,
      evidenceDirection: 'POSITIVE_AND_NEGATIVE',
    });
    // One day before 6-month cutoff (2026-02-10) so purge deletes >= 1 row; last active 2026-06-17 -> 75 inactive days.
    await h.confirmed(
      src.id,
      h.report(
        ['email', 'day', 'event'],
        [
          ['n1f-lan@acme.vn', '2026-02-10', 'open'],
          ['n1f-lan@acme.vn', '2026-06-17', 'open'],
        ],
      ),
      { coverageFrom: '2026-01-15', coverageTo: '2026-08-31' },
    );
    await rules.runNow(new Date('2026-09-01T10:00:00+07:00'));
    const before = await recOf(lan, app.applicationId);
    expect(before).toMatchObject({ group: 'G4', inactive_days: 75, tier: 'REVIEW', last_active_date: '2026-06-17' });

    await closeRec(before.id, '2026-09-01T10:15:00+07:00');
    const purged = await retention.purge(new Date('2026-09-01T10:30:00+07:00'));
    expect(purged.activityDays).toBeGreaterThanOrEqual(1);

    await rules.runNow(new Date('2026-09-01T11:00:00+07:00'));
    const after = await recOf(lan, app.applicationId);

    expect(after.id).not.toBe(before.id);
    expect(after.group).toBe(before.group);
    expect(after.inactive_days).toBe(before.inactive_days);
    expect(after.tier).toBe(before.tier);
    expect(after.evidence.potentialSaving?.amountAtPointMinor).toBe(
      before.evidence.potentialSaving?.amountAtPointMinor,
    );
  });

  it('VD-N1s: G4 with null lastActiveDate created 01/09 ignores old 15/01 activity (OPEN & RECLAIM_DECIDED) and negates on 05/09', async () => {
    pretendBusinessToday(h.ctx.app, '2026-09-01');
    const app = await h.usageApp();
    await h.seatsOn(app.subscriptionId!, [
      { code: 'N1S-LAN', grantedOn: '2026-01-10' },
      { code: 'N1S-MINH', grantedOn: '2026-01-10' },
    ]);
    const lan = await h.person('N1S-LAN');
    const minh = await h.person('N1S-MINH');
    const src = await h.source(app.applicationId, {
      ...EVENT_SOURCE,
      evidenceDirection: 'POSITIVE_AND_NEGATIVE',
    });
    await h.confirmed(
      src.id,
      h.report(
        ['email', 'day', 'event'],
        [
          ['n1s-lan@acme.vn', '2026-02-10', 'open'],
          ['n1s-minh@acme.vn', '2026-02-10', 'open'],
        ],
      ),
      { coverageFrom: '2026-02-01', coverageTo: '2026-08-31' },
    );
    await retention.purge(new Date('2026-09-01T09:00:00+07:00'));
    await runNowAt('2026-09-01');

    const lanRec = await recOf(lan, app.applicationId);
    const minhRec = await recOf(minh, app.applicationId);
    expect(lanRec).toMatchObject({ group: 'G4', state: 'OPEN', last_active_date: null });
    expect(minhRec).toMatchObject({ group: 'G4', state: 'OPEN', last_active_date: null });

    await h.ctx.sql.query(
      `UPDATE ghost_seat_recommendations SET created_at = '2026-09-01T10:00:00+07:00' WHERE id = ANY($1::uuid[])`,
      [[lanRec.id, minhRec.id]],
    );
    await h.ctx.sql.query(`UPDATE ghost_seat_recommendations SET state = 'RECLAIM_DECIDED' WHERE id = $1`, [
      minhRec.id,
    ]);

    // Case 1: old activity on 2026-01-15 (< 2026-03-01 cutoff) must neither negate OPEN nor flag RECLAIM_DECIDED.
    pretendBusinessToday(h.ctx.app, '2026-09-06');
    await h.confirmed(
      src.id,
      h.report(
        ['email', 'day', 'event'],
        [
          ['n1s-lan@acme.vn', '2026-01-15', 'open'],
          ['n1s-minh@acme.vn', '2026-01-15', 'open'],
        ],
      ),
      { coverageFrom: '2026-01-01', coverageTo: '2026-01-31' },
    );
    expect(await recOf(lan, app.applicationId)).toMatchObject({ id: lanRec.id, state: 'OPEN', close_reason: null });
    expect(await recOf(minh, app.applicationId)).toMatchObject({
      id: minhRec.id,
      state: 'RECLAIM_DECIDED',
      activity_after_decision_on: null,
    });

    // Case 2: activity on 2026-09-05 (>= cutoff) negates OPEN.
    await h.confirmed(src.id, h.report(['email', 'day', 'event'], [['n1s-lan@acme.vn', '2026-09-05', 'open']]), {
      coverageFrom: '2026-09-01',
      coverageTo: '2026-09-06',
    });
    expect(await recOf(lan, app.applicationId)).toMatchObject({
      id: lanRec.id,
      state: 'CLOSED',
      close_reason: 'NEGATED',
    });
  });

  it('VD-N1i: same person held since 01/2026 with last activity 10/02 stays G4 with same tier, saving, confidence and null lastActiveDate after purge', async () => {
    pretendBusinessToday(h.ctx.app, '2026-09-15');
    const app = await h.usageApp();
    await h.seatsOn(app.subscriptionId!, [{ code: 'N1I-LAN', grantedOn: '2026-01-10' }]);
    const lan = await h.person('N1I-LAN');
    const src = await h.source(app.applicationId, {
      ...AGGREGATE_SOURCE,
      evidenceDirection: 'POSITIVE_AND_NEGATIVE',
    });
    await h.confirmed(src.id, h.report(['email', 'last_active'], [['n1i-lan@acme.vn', '2026-02-10']]), {
      coverageFrom: '2026-01-10',
      coverageTo: '2026-09-14',
    });
    // Ended mapping before 2026-02-10 exercises contradictionsOf (must NOT become a contradiction after purge).
    await h.ctx.sql.query(
      `INSERT INTO usage_identity_mappings (organization_id, application_id, identifier_type, normalized_identifier, raw_identifier,
         employee_id, method, confidence, created_at, ended_at, ended_by_app_user_id, end_reason)
       VALUES ($1, $2, 'EMAIL', 'old-n1i@acme.vn', 'old-n1i@acme.vn', $3, 'EXACT_EMAIL', 'HIGH',
         '2026-01-15T00:00:00Z', '2026-02-05T00:00:00Z', $4, 'old alias')`,
      [h.seed.organizationId, app.applicationId, lan, h.it1.appUserId],
    );
    await rules.runNow(new Date('2026-09-15T10:00:00+07:00'));
    const before = await recOf(lan, app.applicationId);
    expect(before).toMatchObject({ group: 'G4', activity_status: 'INACTIVE', last_active_date: '2026-02-10' });

    await closeRec(before.id, '2026-09-15T10:15:00+07:00');
    const purged = await retention.purge(new Date('2026-09-15T10:30:00+07:00'));
    expect(purged.activityDays).toBeGreaterThanOrEqual(1);

    await rules.runNow(new Date('2026-09-15T11:00:00+07:00'));
    const after = await recOf(lan, app.applicationId);

    expect(after.id).not.toBe(before.id);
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

  it('VD-N1t: same person matched via ALIAS_RULE keeps MEDIUM confidence before and after purge', async () => {
    pretendBusinessToday(h.ctx.app, '2026-09-15');
    const app = await h.usageApp();
    await h.seatsOn(app.subscriptionId!, [{ code: 'N1T-LAN', grantedOn: '2026-01-10' }]);
    const lan = await h.person('N1T-LAN');
    await h.ctx.sql.query(
      `INSERT INTO usage_identity_mappings (organization_id, application_id, identifier_type, normalized_identifier, raw_identifier,
         employee_id, method, confidence)
       VALUES ($1, $2, 'EMAIL', 'n1t.alias@acme.vn', 'n1t.alias@acme.vn', $3, 'ALIAS_RULE', 'MEDIUM')`,
      [h.seed.organizationId, app.applicationId, lan],
    );
    const src = await h.source(app.applicationId, {
      ...AGGREGATE_SOURCE,
      evidenceDirection: 'POSITIVE_AND_NEGATIVE',
    });
    await h.confirmed(src.id, h.report(['email', 'last_active'], [['n1t.alias@acme.vn', '2026-02-10']]), {
      coverageFrom: '2026-01-10',
      coverageTo: '2026-09-14',
    });

    await runNowAt('2026-09-15');
    const before = await recOf(lan, app.applicationId);
    expect(before).toMatchObject({ group: 'G4', confidence: 'MEDIUM', last_active_date: '2026-02-10' });

    await closeRec(before.id, '2026-09-15T10:15:00+07:00');
    const purged = await retention.purge(new Date('2026-09-15T10:30:00+07:00'));
    expect(purged.activityDays).toBeGreaterThanOrEqual(1);

    await runNowAt('2026-09-15');
    const after = await recOf(lan, app.applicationId);
    expect(after.id).not.toBe(before.id);
    expect(after).toMatchObject({ group: 'G4', confidence: 'MEDIUM', last_active_date: null });
  });

  it('VD-N1u: pre-cutoff legacy report without workspace alongside workspace report keeps HIGH confidence without <80% coverage penalty', async () => {
    pretendBusinessToday(h.ctx.app, '2026-09-15');
    const app = await h.usageApp();
    await h.seatsOn(app.subscriptionId!, [
      { code: 'N1U-LAN', grantedOn: '2025-01-10' },
      { code: 'N1U-OTHER', grantedOn: '2025-01-10' },
    ]);
    const lan = await h.person('N1U-LAN');
    const wsId = (
      await h.ctx.sql.query<{ workspace_id: string }>(`SELECT workspace_id FROM subscriptions WHERE id = $1`, [
        app.subscriptionId,
      ])
    ).rows[0].workspace_id;
    const src = await h.source(app.applicationId, {
      ...AGGREGATE_SOURCE,
      evidenceDirection: 'POSITIVE_AND_NEGATIVE',
    });

    const { import: legacyImport } = await h.confirmed(
      src.id,
      h.report(['email', 'last_active'], [['n1u-other@acme.vn', '2026-02-20']]),
      { coverageFrom: '2025-11-01', coverageTo: '2026-02-28' },
    );
    await h.ctx.sql.query(`UPDATE usage_imports SET workspace_id = NULL WHERE id = $1`, [legacyImport.id]);

    const pWs = await h.previewReport(
      src.id,
      h.report(['email', 'last_active'], [['n1u-other@acme.vn', '2026-09-10']]),
      { coverageFrom: '2026-03-01', coverageTo: '2026-09-14', workspaceId: wsId },
    );
    await h.confirmReport(pWs.id, pWs.previewVersion, { notice: 'SYSTEM_SENT' }).expect(200);

    await runNowAt('2026-09-15');
    const rec = await recOf(lan, app.applicationId);

    expect(rec.confidence).toBe('HIGH');
    expect(rec.evidence.confidence?.reasons ?? []).not.toContain('The sources cover less than 80% of the days judged.');
  });

  it('VD-N1v: stale old source covering before cutoff keeps seat G4 REVIEW (never NEVER_ACTIVE) after switching to a new source and purging', async () => {
    pretendBusinessToday(h.ctx.app, '2026-09-15');
    const app = await h.usageApp();
    await h.seatsOn(app.subscriptionId!, [
      { code: 'N1V-LAN', grantedOn: '2026-01-10' },
      { code: 'N1V-OTHER', grantedOn: '2026-01-10' },
    ]);
    const lan = await h.person('N1V-LAN');
    const oldSrc = await h.source(app.applicationId, {
      ...AGGREGATE_SOURCE,
      name: 'Old source N1v',
      evidenceDirection: 'POSITIVE_AND_NEGATIVE',
    });
    const newSrc = await h.source(app.applicationId, {
      ...AGGREGATE_SOURCE,
      name: 'New source N1v',
      evidenceDirection: 'POSITIVE_AND_NEGATIVE',
    });
    await h.confirmed(oldSrc.id, h.report(['email', 'last_active'], [['n1v-lan@acme.vn', '2026-02-10']]), {
      coverageFrom: '2026-01-01',
      coverageTo: '2026-02-28',
    });
    await h.confirmed(newSrc.id, h.report(['email', 'last_active'], [['n1v-other@acme.vn', '2026-09-10']]), {
      coverageFrom: '2026-07-10',
      coverageTo: '2026-09-14',
    });

    await runNowAt('2026-09-15');
    const before = await recOf(lan, app.applicationId);
    expect(before).toMatchObject({ group: 'G4', tier: 'REVIEW', last_active_date: '2026-02-10' });

    await closeRec(before.id, '2026-09-15T11:00:00+07:00');
    pretendBusinessToday(h.ctx.app, '2026-09-22');
    await h.confirmed(newSrc.id, h.report(['email', 'last_active'], [['n1v-other@acme.vn', '2026-09-20']]), {
      coverageFrom: '2026-07-10',
      coverageTo: '2026-09-21',
    });
    const purged = await retention.purge(new Date('2026-09-22T10:00:00+07:00'));
    expect(purged.activityDays).toBeGreaterThanOrEqual(1);

    await runNowAt('2026-09-22');
    const after = await recOf(lan, app.applicationId);

    expect(after.id).not.toBe(before.id);
    expect(after).toMatchObject({
      group: 'G4',
      tier: 'REVIEW',
      activity_status: 'INACTIVE',
      last_active_date: null,
    });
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

  it('VD-N1y: pre-cutoff AUTH_ONLY login or DISMISSED unmatched identity keeps HIGH confidence before and after purge for the same person', async () => {
    pretendBusinessToday(h.ctx.app, '2026-09-15');
    // Case 1: activity 10/02 + AUTH_ONLY login 20/02 (between last active and cutoff 15/03).
    const app1 = await h.usageApp();
    await h.seatsOn(app1.subscriptionId!, [{ code: 'N1Y-AUTH', grantedOn: '2026-01-10' }]);
    const emp1 = await h.person('N1Y-AUTH');
    const src1 = await h.source(app1.applicationId, { ...EVENT_SOURCE, evidenceDirection: 'POSITIVE_AND_NEGATIVE' });
    const { import: imp1 } = await h.confirmed(
      src1.id,
      h.report(['email', 'day', 'event'], [['n1y-auth@acme.vn', '2026-02-10', 'open']]),
      { coverageFrom: '2026-01-10', coverageTo: '2026-09-14' },
    );
    await h.ctx.sql.query(
      `INSERT INTO usage_activity_days (id, organization_id, source_id, import_id, application_id, identifier_type,
        normalized_identifier, activity_date, event_class, basis)
       VALUES (gen_random_uuid(), $1, $2, $3, $4, 'EMAIL', 'n1y-auth@acme.vn', '2026-02-20'::date, 'AUTH_ONLY', 'ACTIVE_DATE')`,
      [h.seed.organizationId, src1.id, imp1.id, app1.applicationId],
    );

    // Case 2: activity 10/02 + DISMISSED unmatched identity with last activity 20/02.
    const app2 = await h.usageApp();
    await h.seatsOn(app2.subscriptionId!, [{ code: 'N1Y-UNM', grantedOn: '2026-01-10' }]);
    const emp2 = await h.person('N1Y-UNM');
    const src2 = await h.source(app2.applicationId, { ...EVENT_SOURCE, evidenceDirection: 'POSITIVE_AND_NEGATIVE' });
    await h.confirmed(
      src2.id,
      h.report(
        ['email', 'day', 'event'],
        [
          ['n1y-unm@acme.vn', '2026-02-10', 'open'],
          ['stranger-n1y@external.test', '2026-02-20', 'open'],
        ],
      ),
      { coverageFrom: '2026-01-10', coverageTo: '2026-09-14' },
    );
    await h.ctx.sql.query(
      `UPDATE usage_unmatched_identities
          SET status = 'DISMISSED', handled_at = now(), handled_by_app_user_id = $2, note = 'external'
        WHERE application_id = $1 AND normalized_identifier = 'stranger-n1y@external.test'`,
      [app2.applicationId, h.it1.appUserId],
    );

    await runNowAt('2026-09-15');
    const before1 = await recOf(emp1, app1.applicationId);
    const before2 = await recOf(emp2, app2.applicationId);
    expect(before1).toMatchObject({ group: 'G4', tier: 'ACTION', confidence: 'HIGH' });
    expect(before2).toMatchObject({ group: 'G4', tier: 'ACTION', confidence: 'HIGH' });

    await closeRec(before1.id, '2026-09-15T10:10:00+07:00');
    await closeRec(before2.id, '2026-09-15T10:10:00+07:00');
    await retention.purge(new Date('2026-09-15T10:20:00+07:00'));

    await runNowAt('2026-09-15');
    expect(await recOf(emp1, app1.applicationId)).toMatchObject({
      group: 'G4',
      tier: 'ACTION',
      confidence: 'HIGH',
      last_active_date: null,
    });
    expect(await recOf(emp2, app2.applicationId)).toMatchObject({
      group: 'G4',
      tier: 'ACTION',
      confidence: 'HIGH',
      last_active_date: null,
    });
  });

  it('VD-N1ab: seat granted after cutoff (01/05) with never-used report covering 10/01..14/09 stays G3 NEVER_ACTIVE after purge', async () => {
    pretendBusinessToday(h.ctx.app, '2026-09-15');
    const app = await h.usageApp();
    await h.seatsOn(app.subscriptionId!, [
      { code: 'N1AB-NEW', grantedOn: '2026-05-01' },
      { code: 'N1AB-PEER', grantedOn: '2026-01-10' },
    ]);
    const emp = await h.person('N1AB-NEW');
    const src = await h.source(app.applicationId, { ...EVENT_SOURCE, evidenceDirection: 'POSITIVE_AND_NEGATIVE' });
    await h.confirmed(src.id, h.report(['email', 'day', 'event'], [['n1ab-peer@acme.vn', '2026-09-10', 'open']]), {
      coverageFrom: '2026-01-10',
      coverageTo: '2026-09-14',
    });

    await retention.purge(new Date('2026-09-15T10:00:00+07:00'));
    await runNowAt('2026-09-15');

    expect(await recOf(emp, app.applicationId)).toMatchObject({
      group: 'G3',
      activity_status: 'NEVER_ACTIVE',
    });
  });

  it('VD-N1ae: G4 with null lastActiveDate created 01/09 negates when March report imported on 15/10 has activity on 10/03 (after createdOn cutoff 01/03)', async () => {
    pretendBusinessToday(h.ctx.app, '2026-09-01');
    const app = await h.usageApp();
    await h.seatsOn(app.subscriptionId!, [
      { code: 'N1AE-LAN', grantedOn: '2026-01-10' },
      { code: 'N1AE-OTHER', grantedOn: '2026-01-10' },
    ]);
    const lan = await h.person('N1AE-LAN');
    const src = await h.source(app.applicationId, { ...EVENT_SOURCE, evidenceDirection: 'POSITIVE_AND_NEGATIVE' });
    // Leave March uncovered so the March report imported later is not superseded.
    await h.confirmed(src.id, h.report(['email', 'day', 'event'], [['n1ae-lan@acme.vn', '2026-02-10', 'open']]), {
      coverageFrom: '2026-01-10',
      coverageTo: '2026-02-28',
    });
    await h.confirmed(src.id, h.report(['email', 'day', 'event'], [['n1ae-other@acme.vn', '2026-08-20', 'open']]), {
      coverageFrom: '2026-04-01',
      coverageTo: '2026-08-31',
    });

    await retention.purge(new Date('2026-09-01T09:00:00+07:00'));
    await runNowAt('2026-09-01');
    const rec = await recOf(lan, app.applicationId);
    expect(rec).toMatchObject({ group: 'G4', state: 'OPEN', last_active_date: null });
    await h.ctx.sql.query(
      `UPDATE ghost_seat_recommendations SET created_at = '2026-09-01T10:00:00+07:00' WHERE id = $1`,
      [rec.id],
    );

    // On 15/10, cutoff from today would be 15/04, while cutoff from createdOn (01/09) is 01/03 -> 10/03 must negate.
    pretendBusinessToday(h.ctx.app, '2026-10-15');
    await h.confirmed(src.id, h.report(['email', 'day', 'event'], [['n1ae-lan@acme.vn', '2026-03-10', 'open']]), {
      coverageFrom: '2026-03-01',
      coverageTo: '2026-03-31',
    });
    await runNowAt('2026-10-15');

    expect(await recOf(lan, app.applicationId)).toMatchObject({ state: 'CLOSED', close_reason: 'NEGATED' });
  });
});
