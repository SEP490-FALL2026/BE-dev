import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { PlanUsageRepo } from '../../../src/modules/catalog/plan/plan-usage.repo';
import { createActivatedAccount } from '../../support/api-accounts';
import { declareApplication, declarePlan } from '../../support/builders/catalog.builder';
import { pretendBusinessToday } from '../../support/pretend-today';
import { UsageHarness } from '../../support/vendor-usage-harness';

const h = new UsageHarness();
const TODAY = '2026-09-02';
const WINDOW = { coverageFrom: '2026-06-01', coverageTo: '2026-08-31' };

interface FindingRow {
  employee_id: string;
  status: string;
  activity_seen: boolean;
  member_on: string | null;
}

describe('working declared workspace admins in vendor usage import (SPEC 1.3 VD-1..VD-6)', () => {
  beforeAll(async () => {
    await h.start();
  }, 360000);

  beforeEach(() => {
    pretendBusinessToday(h.ctx.app, TODAY);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await h.stop();
  }, 120000);

  const aggregate = (lines: string[][]) => h.report(['email', 'last_active'], lines);

  async function findingsOf(applicationId: string, employeeId: string): Promise<FindingRow[]> {
    return (
      await h.ctx.sql.query<FindingRow>(
        `SELECT employee_id, status::text, activity_seen, to_char(member_on, 'YYYY-MM-DD') AS member_on
           FROM usage_no_assignment_findings
          WHERE application_id = $1 AND employee_id = $2
          ORDER BY id`,
        [applicationId, employeeId],
      )
    ).rows;
  }

  async function workspaceOfApplication(applicationId: string): Promise<string> {
    const res = await h.ctx.sql.query<{ workspace_id: string }>(
      `SELECT sl.workspace_id
         FROM subscription_lines sl
         JOIN plans p ON p.id = sl.plan_id
        WHERE p.application_id = $1
        LIMIT 1`,
      [applicationId],
    );

    return res.rows[0].workspace_id;
  }

  async function addWorkspaceAdmin(workspaceId: string, employeeId: string, role: 'OWNER' | 'ADMIN' = 'ADMIN') {
    await h.ctx.sql.query(
      `INSERT INTO workspace_admins (workspace_id, employee_id, role)
       VALUES ($1, $2, $3::"WorkspaceRole")
       ON CONFLICT (workspace_id, employee_id) DO NOTHING`,
      [workspaceId, employeeId, role],
    );
  }

  it('VD-1: does not open MEMBER finding for a working declared workspace admin with no seat and no activity', async () => {
    const { applicationId } = await h.usageApp();
    // h.it1 is automatically declared OWNER of the application's workspace by declareSubscription -> ensureVendorAdmins.
    const source = await h.source(applicationId);

    await h.confirmed(source.id, aggregate([[h.it1.email, '']]), WINDOW);

    expect(await findingsOf(applicationId, h.it1.employeeId)).toEqual([]);
  });

  it('VD-20(e) excludes the emergency account from vendor member findings', async () => {
    const { applicationId } = await h.usageApp();
    const workspaceId = await workspaceOfApplication(applicationId);
    const {
      rows: [line],
    } = await h.ctx.sql.query<{ id: string }>(
      `SELECT sl.id FROM subscription_lines sl JOIN plans p ON p.id = sl.plan_id WHERE p.application_id = $1`,
      [applicationId],
    );
    const path = `/api/v1/workspaces/${workspaceId}`;
    const workspace = await request(h.server()).get(path).set(h.as(h.it1)).expect(200);
    const patched = await request(h.server())
      .patch(path)
      .set(h.as(h.it1))
      .send({
        expectedUpdatedAt: h.dataOf<{ updatedAt: string }>(workspace).updatedAt,
        emergencyAccount: {
          identity: 'breakglass@co',
          occupiesSeat: true,
          holderEmployeeId: h.it1.employeeId,
          lastReviewedOn: TODAY,
          subscriptionLineId: line.id,
        },
      })
      .expect(200);
    expect(h.dataOf(patched)).toMatchObject({ emergencyAccount: { seatState: 'OCCUPYING' } });

    const source = await h.source(applicationId);
    await h.confirmed(
      source.id,
      aggregate([
        ['breakglass@co', ''],
        [h.employee.email, ''],
      ]),
      WINDOW,
    );
    const findings = await h.ctx.sql.query<{ employee_id: string }>(
      'SELECT employee_id FROM usage_no_assignment_findings WHERE application_id = $1',
      [applicationId],
    );
    expect(findings.rows).toEqual([{ employee_id: h.employee.employeeId }]);
    const unmatched = await h.ctx.sql.query(
      'SELECT id FROM usage_unmatched_identities WHERE application_id = $1 AND normalized_identifier = $2',
      [applicationId, 'breakglass@co'],
    );
    expect(unmatched.rows).toEqual([]);
  });

  it('VD-1b: keeps an existing open MEMBER finding for a working declared admin untouched and opens no new one', async () => {
    const { applicationId } = await h.usageApp();
    const source = await h.source(applicationId);
    const first = await h.confirmed(source.id, aggregate([[h.it1.email, '']]), WINDOW);

    // Pre-existing MEMBER finding from an earlier import before the rule took effect.
    await h.ctx.sql.query(
      `INSERT INTO usage_no_assignment_findings
         (id, organization_id, application_id, employee_id, first_activity_date, last_activity_date, member_on, activity_seen, last_import_id, status)
       VALUES (gen_random_uuid(), $1, $2, $3, '2026-07-31', '2026-07-31', '2026-07-31', false, $4, 'OPEN')`,
      [h.seed.organizationId, applicationId, h.it1.employeeId, first.preview.id],
    );

    await h.confirmed(source.id, aggregate([[h.it1.email, '']]), {
      coverageFrom: '2026-08-01',
      coverageTo: '2026-09-01',
    });

    expect(await findingsOf(applicationId, h.it1.employeeId)).toEqual([
      {
        employee_id: h.it1.employeeId,
        status: 'OPEN',
        activity_seen: false,
        member_on: '2026-07-31',
      },
    ]);
  });

  it('VD-2: still opens ACTIVITY finding (activity_seen = true, member_on IS NULL) when a working declared admin has VALUE activity', async () => {
    const { applicationId } = await h.usageApp();
    const source = await h.source(applicationId);

    await h.confirmed(source.id, aggregate([[h.it1.email, '2026-08-15']]), WINDOW);

    expect(await findingsOf(applicationId, h.it1.employeeId)).toEqual([
      {
        employee_id: h.it1.employeeId,
        status: 'OPEN',
        activity_seen: true,
        member_on: null,
      },
    ]);
  });

  it('VD-3: opens MEMBER finding for a matched employee who is not a declared workspace admin', async () => {
    const { applicationId } = await h.usageApp();
    const personId = await h.person('VD3REG');
    const source = await h.source(applicationId);

    await h.confirmed(source.id, aggregate([['vd3reg@acme.vn', '']]), WINDOW);

    expect(await findingsOf(applicationId, personId)).toEqual([
      {
        employee_id: personId,
        status: 'OPEN',
        activity_seen: false,
        member_on: WINDOW.coverageTo,
      },
    ]);
  });

  it('VD-4: opens MEMBER finding when the person is a working declared admin of another application of the same vendor', async () => {
    const vendorName = h.unique('SharedVendor');
    const appOther = await declareApplication(h.ctx, h.it1.accessToken, {
      name: h.unique('OtherApp'),
      kind: 'SAAS',
      vendorName,
      dataSensitivity: 'LOW',
    });
    const planOther = await declarePlan(h.ctx, h.it1.accessToken, {
      applicationId: appOther,
      name: h.unique('OtherPlan'),
      provisioningType: 'K2',
      pricingModel: 'PER_SEAT',
      controlLevel: 'FULL',
    });
    const appTarget = await declareApplication(h.ctx, h.it1.accessToken, {
      name: h.unique('TargetApp'),
      kind: 'SAAS',
      vendorName,
      dataSensitivity: 'LOW',
    });

    // Dedicated IT Admin who is ONLY declared on a separate workspace serving appOther (not appTarget).
    const adminOther = await createActivatedAccount(h.ctx, h.seed, {
      code: 'VD4ADM',
      email: 'vd4adm@acme.vn',
      role: 'IT_ADMIN',
      admin: h.admin,
    });
    const vendorRow = await h.ctx.sql.query<{ vendor_id: string }>(`SELECT vendor_id FROM applications WHERE id = $1`, [
      appOther,
    ]);
    const vendorId = vendorRow.rows[0].vendor_id;
    const wsOther = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO workspaces (id, organization_id, vendor_id, name, normalized_name, responsible_it_admin_employee_id, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, now())`,
      [wsOther, h.seed.organizationId, vendorId, 'WS-Other-VD4', `ws-other-vd4-${wsOther}`, adminOther.employeeId],
    );
    await addWorkspaceAdmin(wsOther, adminOther.employeeId, 'OWNER');

    // Serving subscription on wsOther -> appOther only.
    const subOther = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO subscriptions
         (id, organization_id, plan_id, kind, status, purchased_quantity, unit_price_minor, unit_price_currency,
          monthly_unit_price_minor, price_recorded_on, price_rate, price_rate_date, price_rate_source,
          price_reporting_minor, price_reporting_currency, billing_cycle, commitment_term_months,
          start_date, end_date, workspace_id, updated_at)
       VALUES ($1, $2, $3, 'TERM', 'ACTIVE', 10, 100000, 'VND', 100000, '2026-01-01', 1, '2026-01-01', 'SAME_CURRENCY',
               100000, 'VND', 'MONTHLY', 1, '2026-01-01', '2026-12-31', $4, now())`,
      [subOther, h.seed.organizationId, planOther, wsOther],
    );

    const sourceTarget = await h.source(appTarget);
    await h.confirmed(sourceTarget.id, aggregate([[adminOther.email, '']]), WINDOW);

    expect(await findingsOf(appTarget, adminOther.employeeId)).toEqual([
      {
        employee_id: adminOther.employeeId,
        status: 'OPEN',
        activity_seen: false,
        member_on: WINDOW.coverageTo,
      },
    ]);
  });

  it('VD-5: PlanUsageRepo.findDeclaredAdminEmployeeIdsOfApplication returns deduplicated admins of serving workspaces only', async () => {
    const repo = h.ctx.app.get(PlanUsageRepo, { strict: false });
    const vendorName = h.unique('VD5Vendor');
    const appId = await declareApplication(h.ctx, h.it1.accessToken, {
      name: h.unique('VD5App'),
      kind: 'SAAS',
      vendorName,
      dataSensitivity: 'LOW',
    });
    const planId = await declarePlan(h.ctx, h.it1.accessToken, {
      applicationId: appId,
      name: h.unique('VD5Plan'),
      provisioningType: 'K2',
      pricingModel: 'PER_SEAT',
      controlLevel: 'FULL',
    });
    const appEmpty = await declareApplication(h.ctx, h.it1.accessToken, {
      name: h.unique('VD5EmptyApp'),
      kind: 'SAAS',
      vendorName: h.unique('VD5EmptyVendor'),
      dataSensitivity: 'LOW',
    });

    const vendorId = (
      await h.ctx.sql.query<{ vendor_id: string }>(`SELECT vendor_id FROM applications WHERE id = $1`, [appId])
    ).rows[0].vendor_id;

    const empA = await h.person('VD5A');
    const empC = await h.person('VD5C');
    const empD = await h.person('VD5D');
    const empE = await h.person('VD5E');

    const makeWorkspace = async (label: string) => {
      const id = randomUUID();
      await h.ctx.sql.query(
        `INSERT INTO workspaces (id, organization_id, vendor_id, name, normalized_name, responsible_it_admin_employee_id, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, now())`,
        [id, h.seed.organizationId, vendorId, label, `${label.toLowerCase()}-${id}`, h.it1.employeeId],
      );
      return id;
    };

    const makeSub = async (opts: {
      workspaceId: string;
      status: 'DRAFT' | 'ACTIVE';
      startDate: string;
      endDate: string;
    }) => {
      const id = randomUUID();
      await h.ctx.sql.query(
        `INSERT INTO subscriptions
           (id, organization_id, plan_id, kind, status, purchased_quantity, unit_price_minor, unit_price_currency,
            monthly_unit_price_minor, price_recorded_on, price_rate, price_rate_date, price_rate_source,
            price_reporting_minor, price_reporting_currency, billing_cycle, commitment_term_months,
            start_date, end_date, workspace_id, updated_at)
         VALUES ($1, $2, $3, 'TERM', $4::"SubscriptionStatus", 10, 100000, 'VND', 100000, '2026-01-01', 1, '2026-01-01',
                 'SAME_CURRENCY', 100000, 'VND', 'MONTHLY', 1, $5::date, $6::date, $7, now())`,
        [id, h.seed.organizationId, planId, opts.status, opts.startDate, opts.endDate, opts.workspaceId],
      );
      return id;
    };

    const makeLine = async (opts: { subscriptionId: string; workspaceId: string; closedOn: string | null }) => {
      await h.ctx.sql.query(
        `INSERT INTO subscription_lines (id, organization_id, subscription_id, workspace_id, plan_id, monthly_unit_price_minor, closed_on, closed_reason, updated_at)
         VALUES (gen_random_uuid(), $1, $2, $3, $4, 100000, $5::date, $6, now())`,
        [
          h.seed.organizationId,
          opts.subscriptionId,
          opts.workspaceId,
          planId,
          opts.closedOn,
          opts.closedOn ? 'ENDED' : null,
        ],
      );
    };

    // (a) W1: open SubscriptionLine on serving ACTIVE period; admin A
    const w1 = await makeWorkspace('VD5-W1');
    await addWorkspaceAdmin(w1, empA, 'OWNER');
    const subW1 = await makeSub({ workspaceId: w1, status: 'ACTIVE', startDate: '2026-01-01', endDate: '2026-12-31' });
    await makeLine({ subscriptionId: subW1, workspaceId: w1, closedOn: null });

    // (b) W2: legacy ACTIVE subscription without lines, serving today; admins A (duplicate) and C
    const w2 = await makeWorkspace('VD5-W2');
    await addWorkspaceAdmin(w2, empA, 'OWNER');
    await addWorkspaceAdmin(w2, empC, 'ADMIN');
    await makeSub({ workspaceId: w2, status: 'ACTIVE', startDate: '2026-01-01', endDate: '2026-12-31' });

    // (c) W3: only closed SubscriptionLine (closed_on NOT NULL); admin D
    const w3 = await makeWorkspace('VD5-W3');
    await addWorkspaceAdmin(w3, empD, 'OWNER');
    const subW3 = await makeSub({ workspaceId: w3, status: 'ACTIVE', startDate: '2026-01-01', endDate: '2026-12-31' });
    await makeLine({ subscriptionId: subW3, workspaceId: w3, closedOn: '2026-08-01' });

    // (d) W4a/b/c: non-serving periods — DRAFT (with line), not-yet-started (with line), expired (without line); admin E
    const w4Draft = await makeWorkspace('VD5-W4-Draft');
    await addWorkspaceAdmin(w4Draft, empE, 'OWNER');
    const subW4Draft = await makeSub({
      workspaceId: w4Draft,
      status: 'DRAFT',
      startDate: '2026-01-01',
      endDate: '2026-12-31',
    });
    await makeLine({ subscriptionId: subW4Draft, workspaceId: w4Draft, closedOn: null });

    const w4Future = await makeWorkspace('VD5-W4-Future');
    await addWorkspaceAdmin(w4Future, empE, 'OWNER');
    const subW4Future = await makeSub({
      workspaceId: w4Future,
      status: 'ACTIVE',
      startDate: '2026-10-01',
      endDate: '2027-09-30',
    });
    await makeLine({ subscriptionId: subW4Future, workspaceId: w4Future, closedOn: null });

    const w4Expired = await makeWorkspace('VD5-W4-Expired');
    await addWorkspaceAdmin(w4Expired, empE, 'OWNER');
    await makeSub({ workspaceId: w4Expired, status: 'ACTIVE', startDate: '2025-01-01', endDate: '2025-12-31' });

    const wClosed = await makeWorkspace('VD5-W5-Closed');
    await addWorkspaceAdmin(wClosed, empE, 'OWNER');
    const subClosed = await makeSub({
      workspaceId: wClosed,
      status: 'ACTIVE',
      startDate: '2026-01-01',
      endDate: '2026-12-31',
    });
    await h.ctx.sql.query(
      `UPDATE subscriptions SET closed_at = '2026-08-01T00:00:00Z', closed_reason = 'K1_WITHOUT_SUBSCRIPTION' WHERE id = $1`,
      [subClosed],
    );

    const ids = await repo.findDeclaredAdminEmployeeIdsOfApplication(appId, TODAY);
    expect(ids).toHaveLength(2);
    expect([...ids].sort()).toEqual([empA, empC].sort());

    expect(await repo.findDeclaredAdminEmployeeIdsOfApplication(appEmpty, TODAY)).toEqual([]);
  });

  it('VD-6: opens MEMBER finding when declared admin has (a) departure access block or (b) lost IT_ADMIN role', async () => {
    const { applicationId } = await h.usageApp();
    const workspaceId = await workspaceOfApplication(applicationId);

    const blockedAdmin = await createActivatedAccount(h.ctx, h.seed, {
      code: 'VD6BLK',
      email: 'vd6blk@acme.vn',
      role: 'IT_ADMIN',
      admin: h.admin,
    });
    const demotedAdmin = await createActivatedAccount(h.ctx, h.seed, {
      code: 'VD6DEM',
      email: 'vd6dem@acme.vn',
      role: 'IT_ADMIN',
      admin: h.admin,
    });
    await addWorkspaceAdmin(workspaceId, blockedAdmin.employeeId, 'ADMIN');
    await addWorkspaceAdmin(workspaceId, demotedAdmin.employeeId, 'ADMIN');

    // (a) Departure access block effective on or before TODAY
    await h.ctx.sql.query(
      `INSERT INTO employee_access_blocks (employee_id, organization_id, blocked_from, cause)
       VALUES ($1, $2, '2026-09-01', 'DEPARTURE_LAST_DAY')`,
      [blockedAdmin.employeeId, h.seed.organizationId],
    );

    // (b) IT_ADMIN role revoked
    await h.ctx.sql.query(
      `UPDATE role_grants SET revoked_at = now()
        WHERE app_user_id = $1 AND role = 'IT_ADMIN' AND revoked_at IS NULL`,
      [demotedAdmin.appUserId],
    );

    const source = await h.source(applicationId);
    await h.confirmed(
      source.id,
      aggregate([
        [blockedAdmin.email, ''],
        [demotedAdmin.email, ''],
      ]),
      WINDOW,
    );

    expect(await findingsOf(applicationId, blockedAdmin.employeeId)).toEqual([
      {
        employee_id: blockedAdmin.employeeId,
        status: 'OPEN',
        activity_seen: false,
        member_on: WINDOW.coverageTo,
      },
    ]);
    expect(await findingsOf(applicationId, demotedAdmin.employeeId)).toEqual([
      {
        employee_id: demotedAdmin.employeeId,
        status: 'OPEN',
        activity_seen: false,
        member_on: WINDOW.coverageTo,
      },
    ]);
  });
});
