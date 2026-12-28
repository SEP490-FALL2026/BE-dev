import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { addDays } from '../../../src/core/business-date';
import { UsageRulesService } from '../../../src/modules/optimization/usage-rules/usage-rules.service';
import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { SubscriptionPeriodApi } from '../../../src/modules/catalog/public/subscription-period.api';
import { principalOf } from '../../support/builders/account.builder';
import { declarePlan, declareSubscription } from '../../support/builders/catalog.builder';
import { pretendBusinessToday } from '../../support/pretend-today';
import { AGGREGATE_SOURCE, UsageHarness } from '../../support/vendor-usage-harness';

const h = new UsageHarness();
const today = '2026-09-02';

beforeAll(async () => {
  await h.start();
  pretendBusinessToday(h.ctx.app, today);
}, 180000);

afterAll(async () => {
  jest.restoreAllMocks();
  await h.stop();
});

async function secondWorkspace(planId: string, subscriptionId: string, startDate = '2026-01-05') {
  const secondId = randomUUID();
  await h.ctx.sql.query(
    `INSERT INTO workspaces (id, organization_id, vendor_id, name, normalized_name,
       responsible_it_admin_employee_id, primary_owner_employee_id, updated_at)
     SELECT $1::uuid, w.organization_id, w.vendor_id, 'Second workspace', 'second workspace',
       w.responsible_it_admin_employee_id, w.primary_owner_employee_id, now()
     FROM workspaces w JOIN subscriptions s ON s.workspace_id = w.id WHERE s.id = $2::uuid`,
    [secondId, subscriptionId],
  );
  await h.ctx.sql.query(
    `INSERT INTO workspace_admins (workspace_id, employee_id, role)
     SELECT $1::uuid, a.employee_id, a.role FROM workspace_admins a
     JOIN subscriptions s ON s.workspace_id = a.workspace_id WHERE s.id = $2::uuid`,
    [secondId, subscriptionId],
  );
  const secondSubscription = await declareSubscription(h.ctx, h.it1.accessToken, {
    planId,
    workspaceId: secondId,
    kind: 'TERM',
    unitPrice: { amount: '1000000', currency: 'VND' },
    billingCycle: 'MONTHLY',
    startDate,
    purchasedQuantity: 5,
  });
  return { secondId, secondSubscription };
}

it('VD-I3c and VD-I3h persist the selected workspace and keep reports from other workspaces', async () => {
  const { applicationId, planId, subscriptionId } = await h.usageApp();
  const source = await h.source(applicationId, { ...AGGREGATE_SOURCE, evidenceDirection: 'POSITIVE_AND_NEGATIVE' });
  const coverageTo = addDays(today, -1);
  const fields = { coverageFrom: addDays(coverageTo, -95), coverageTo };
  await h.seatsOn(subscriptionId!, [{ code: 'I3-IMPORT-A', grantedOn: '2026-02-01' }]);
  const first = await h.previewReport(
    source.id,
    h.report(['email', 'last_active'], [['i3-import-a@acme.vn', coverageTo]]),
    fields,
  );
  expect(typeof first.workspace?.id).toBe('string');
  expect(typeof first.workspace?.name).toBe('string');
  const { secondId, secondSubscription } = await secondWorkspace(planId!, subscriptionId!);
  await h.seatsOn(secondSubscription, [{ code: 'I3-IMPORT-B', grantedOn: '2026-02-01' }]);
  const report = h.report(['email', 'last_active'], [['i3-import-b@acme.vn', coverageTo]]);

  expect(h.codeOf(await h.uploadReport(source.id, report, fields).expect(422))).toBe('USAGE_IMPORT.WORKSPACE_REQUIRED');
  expect(h.codeOf(await h.uploadReport(source.id, report, { ...fields, workspaceId: randomUUID() }).expect(422))).toBe(
    'USAGE_IMPORT.WORKSPACE_MISMATCH',
  );
  const second = await h.previewReport(source.id, report, { ...fields, workspaceId: secondId });
  expect(second.workspace).toEqual({ id: secondId, name: 'Second workspace' });
  const detail = await request(h.server()).get(`/api/v1/usage-imports/${second.id}`).set(h.as(h.it1)).expect(200);
  expect(h.dataOf(detail)).toMatchObject({ workspace: second.workspace });

  const initial = await h.confirmReport(first.id, first.previewVersion, { notice: 'SYSTEM_SENT' }).expect(200);
  expect(h.dataOf(initial)).toMatchObject({ import: { workspace: first.workspace } });
  const confirmed = await h.confirmReport(second.id, second.previewVersion).expect(200);
  expect(h.dataOf(confirmed)).toMatchObject({ import: { workspace: second.workspace, result: { daysSuperseded: 0 } } });
  const { rows: retained } = await h.ctx.sql.query<{ replacement: string | null }>(
    'SELECT superseded_by_import_id AS replacement FROM usage_activity_days WHERE import_id = $1',
    [first.id],
  );
  expect(retained).toEqual([{ replacement: null }]);
  const history = await request(h.server())
    .get('/api/v1/usage-imports')
    .query({ sourceId: source.id })
    .set(h.as(h.it1))
    .expect(200);
  const items = h.dataOf<{ items: { id: string; workspace: unknown }[] }>(history).items;
  expect(items.find(({ id }) => id === first.id)?.workspace).toEqual(first.workspace);
  expect(items.find(({ id }) => id === second.id)?.workspace).toEqual(second.workspace);
});

async function importMembers(sourceId: string, code: string, coverageTo: string, workspaceId?: string) {
  const report = h.report(['email', 'last_active'], [[`${code.toLowerCase()}@acme.vn`, coverageTo]]);
  const preview = await h.previewReport(sourceId, report, {
    coverageFrom: addDays(coverageTo, -95),
    coverageTo,
    workspaceId,
  });
  await h.confirmReport(preview.id, preview.previewVersion, { notice: 'SYSTEM_SENT' }).expect(200);
  return preview.id;
}

async function recommendations(employeeId: string) {
  const { rows } = await h.ctx.sql.query<{ group: string }>(
    `SELECT "group"::text FROM ghost_seat_recommendations WHERE employee_id = $1 AND "group" IN ('G3', 'G4')`,
    [employeeId],
  );
  return rows;
}

async function notices(applicationId: string) {
  const { rows } = await h.ctx.sql.query<{ params: { coverageTo: string; workspaceName?: string } }>(
    `SELECT params FROM in_app_notifications WHERE code = 'USAGE_SOURCE_STALE' AND subject_id = $1`,
    [applicationId],
  );
  return rows.map((row) => row.params);
}

it('VD-I3 omitting a holder of B from the only report in A does not cause a reclaim recommendation', async () => {
  const day = '2026-11-04';
  pretendBusinessToday(h.ctx.app, day);
  const { applicationId, planId, subscriptionId } = await h.usageApp();
  const source = await h.source(applicationId, { ...AGGREGATE_SOURCE, evidenceDirection: 'POSITIVE_AND_NEGATIVE' });
  const {
    rows: [workspace],
  } = await h.ctx.sql.query<{ workspace_id: string }>('SELECT workspace_id FROM subscriptions WHERE id = $1', [
    subscriptionId,
  ]);
  const { secondSubscription } = await secondWorkspace(planId!, subscriptionId!);
  await h.seatsOn(subscriptionId!, [{ code: 'I3-ONLY-A', grantedOn: '2026-02-01' }]);
  await h.seatsOn(secondSubscription, [{ code: 'I3-MISSING-B', grantedOn: '2026-02-01' }]);
  await importMembers(source.id, 'I3-ONLY-A', addDays(day, -1), workspace.workspace_id);
  expect(await h.ctx.app.get(UsageRulesService).run(new Date())).toMatchObject({ status: 'COMPLETED' });
  expect(await recommendations(await h.person('I3-MISSING-B'))).toEqual([]);
});

it('VD-I3b and VD-I3f judge absences and stale reports within their own workspaces', async () => {
  const day = '2026-09-09';
  pretendBusinessToday(h.ctx.app, day);
  const { applicationId, planId, subscriptionId } = await h.usageApp();
  const source = await h.source(applicationId, { ...AGGREGATE_SOURCE, evidenceDirection: 'POSITIVE_AND_NEGATIVE' });
  const workspace = await h.ctx.sql.query<{ workspace_id: string }>(
    'SELECT workspace_id FROM subscriptions WHERE id = $1',
    [subscriptionId],
  );
  const { secondId, secondSubscription } = await secondWorkspace(planId!, subscriptionId!);
  await h.seatsOn(
    subscriptionId!,
    ['I3-A-ABSENT', 'I3-A-PRESENT'].map((code) => ({ code, grantedOn: '2026-02-01' })),
  );
  await h.seatsOn(
    secondSubscription,
    ['I3-B-ABSENT', 'I3-B-PRESENT'].map((code) => ({ code, grantedOn: '2026-02-01' })),
  );
  const oldEnd = addDays(day, -60);
  await importMembers(source.id, 'I3-B-PRESENT', oldEnd, secondId);
  await importMembers(source.id, 'I3-A-PRESENT', addDays(day, -1), workspace.rows[0].workspace_id);

  expect(await h.ctx.app.get(UsageRulesService).run(new Date())).toMatchObject({ status: 'COMPLETED' });
  expect(await recommendations(await h.person('I3-A-ABSENT'))).toEqual([{ group: 'G3' }]);
  expect(await recommendations(await h.person('I3-B-ABSENT'))).toEqual([]);
  expect(await notices(applicationId)).toEqual([
    expect.objectContaining({ workspaceName: 'Second workspace', coverageTo: oldEnd, freshnessDays: 60 }),
  ]);
});

it('VD-I3d keeps unscoped absence out of both workspaces and reminds both when the report ages', async () => {
  const day = '2026-09-16';
  pretendBusinessToday(h.ctx.app, day);
  const { applicationId, planId, subscriptionId } = await h.usageApp();
  const source = await h.source(applicationId, { ...AGGREGATE_SOURCE, evidenceDirection: 'POSITIVE_AND_NEGATIVE' });
  const oldEnd = addDays(day, -1);
  await h.seatsOn(
    subscriptionId!,
    ['I3-OLD-ABSENT', 'I3-OLD-PRESENT'].map((code) => ({ code, grantedOn: '2026-02-01' })),
  );
  const old = await importMembers(source.id, 'I3-OLD-PRESENT', oldEnd);
  await h.ctx.sql.query('UPDATE usage_imports SET workspace_id = NULL WHERE id = $1', [old]);
  const { secondSubscription } = await secondWorkspace(planId!, subscriptionId!);
  await h.seatsOn(secondSubscription, [{ code: 'I3-OLD-OTHER', grantedOn: '2026-02-01' }]);
  const result = await h.ctx.app.get(UsageRulesService).run(new Date());
  expect(result).toMatchObject({ status: 'COMPLETED' });
  expect(await recommendations(await h.person('I3-OLD-ABSENT'))).toEqual([]);
  expect(await recommendations(await h.person('I3-OLD-OTHER'))).toEqual([]);
  expect(await notices(applicationId)).toEqual([]);
  const staleDay = addDays(day, 14);
  pretendBusinessToday(h.ctx.app, staleDay);
  await h.ctx.app.get(UsageRulesService).run(new Date());
  expect(await notices(applicationId)).toHaveLength(2);
  expect(await notices(applicationId)).toEqual(
    expect.arrayContaining([expect.objectContaining({ workspaceName: 'Second workspace', coverageTo: oldEnd })]),
  );
});

it('VD-I3d reminds only B when A has replaced its historical unscoped evidence', async () => {
  const day = '2026-10-07';
  pretendBusinessToday(h.ctx.app, day);
  const { applicationId, planId, subscriptionId } = await h.usageApp();
  const source = await h.source(applicationId, { ...AGGREGATE_SOURCE, evidenceDirection: 'POSITIVE_AND_NEGATIVE' });
  await h.seatsOn(subscriptionId!, [{ code: 'I3-NEW-A', grantedOn: '2026-02-01' }]);
  const oldEnd = addDays(day, -14);
  const old = await importMembers(source.id, 'I3-NEW-A', oldEnd);
  const {
    rows: [workspace],
  } = await h.ctx.sql.query<{ workspace_id: string }>('SELECT workspace_id FROM subscriptions WHERE id = $1', [
    subscriptionId,
  ]);
  await h.ctx.sql.query('UPDATE usage_imports SET workspace_id = NULL WHERE id = $1', [old]);
  await secondWorkspace(planId!, subscriptionId!);
  await importMembers(source.id, 'I3-NEW-A', addDays(day, -1), workspace.workspace_id);
  await h.ctx.app.get(UsageRulesService).run(new Date());
  expect(await notices(applicationId)).toEqual([
    expect.objectContaining({ workspaceName: 'Second workspace', coverageTo: oldEnd }),
  ]);
});

it('VD-I3g replaces covered days from a historical import when there is one workspace', async () => {
  const day = '2026-10-14';
  pretendBusinessToday(h.ctx.app, day);
  const { applicationId, subscriptionId } = await h.usageApp();
  const source = await h.source(applicationId, { ...AGGREGATE_SOURCE, evidenceDirection: 'POSITIVE_AND_NEGATIVE' });
  await h.seatsOn(
    subscriptionId!,
    ['I3-G-FIRST', 'I3-G-OTHER'].map((code) => ({ code, grantedOn: '2026-02-01' })),
  );
  const end = addDays(day, -1);
  const old = await importMembers(source.id, 'I3-G-FIRST', end);
  await h.ctx.sql.query('UPDATE usage_imports SET workspace_id = NULL WHERE id = $1', [old]);
  const replacement = await importMembers(source.id, 'I3-G-OTHER', end);
  const { rows } = await h.ctx.sql.query<{ replacement: string | null }>(
    'SELECT superseded_by_import_id AS replacement FROM usage_activity_days WHERE import_id = $1',
    [old],
  );
  expect(rows).toEqual([{ replacement }]);
});

it('VD-I3e keeps K1 holders outside the negative evidence of the K2 workspace', async () => {
  const day = '2026-10-21';
  pretendBusinessToday(h.ctx.app, day);
  const { applicationId, subscriptionId } = await h.usageApp();
  const planId = await declarePlan(h.ctx, h.it1.accessToken, {
    applicationId,
    name: 'Plus',
    provisioningType: 'K1',
    pricingModel: 'PER_SEAT',
    controlLevel: 'FULL',
  });
  const person = await h.person('I3-K1');
  await h.written({ planId }, [
    {
      employee_code: 'I3-K1',
      account_identifier: 'i3-k1@acme.vn',
      granted_on: '2026-02-01',
    },
  ]);
  await h.seatsOn(subscriptionId!, [{ code: 'I3-K2-REPORT', grantedOn: '2026-02-01' }]);
  const source = await h.source(applicationId, { ...AGGREGATE_SOURCE, evidenceDirection: 'POSITIVE_AND_NEGATIVE' });
  await importMembers(source.id, 'I3-K2-REPORT', addDays(day, -1));
  expect(await h.ctx.app.get(UsageRulesService).run(new Date())).toMatchObject({ status: 'COMPLETED' });
  expect(await recommendations(person)).toEqual([]);
});

it('VD-I3i and VD-I3k keep B eligible before its recorded renewal and while an expired period still has a holder', async () => {
  const day = '2026-10-28';
  pretendBusinessToday(h.ctx.app, day);
  const { applicationId, planId, subscriptionId } = await h.usageApp();
  const { secondId, secondSubscription } = await secondWorkspace(planId!, subscriptionId!);
  await h.seatsOn(secondSubscription, [{ code: 'I3-B-HOLDER', grantedOn: '2026-02-01' }]);
  const source = await h.source(applicationId, { ...AGGREGATE_SOURCE, evidenceDirection: 'POSITIVE_AND_NEGATIVE' });
  const end = addDays(day, -1);
  const report = h.report(['email', 'last_active'], [['i3-b-holder@acme.vn', end]]);
  const fields = { coverageFrom: addDays(end, -95), coverageTo: end };
  await h.ctx.sql.query('UPDATE subscriptions SET end_date = $2 WHERE id = $1', [secondSubscription, end]);
  expect(h.codeOf(await h.uploadReport(source.id, report, fields).expect(422))).toBe('USAGE_IMPORT.WORKSPACE_REQUIRED');
  expect((await h.previewReport(source.id, report, { ...fields, workspaceId: secondId })).workspace?.id).toBe(secondId);

  const startDate = addDays(day, 3);
  await h.ctx.sql.query('UPDATE subscriptions SET end_date = $2 WHERE id = $1', [
    secondSubscription,
    addDays(startDate, -1),
  ]);
  const actor = await principalOf(h.ctx, h.it1.accessToken);
  const catalog = h.ctx.app.get(SubscriptionPeriodApi);
  await h.ctx.app.get(TransactionRunner).run((tx) =>
    catalog.recordNextPeriod(tx, actor, {
      previousSubscriptionId: secondSubscription,
      billingCycle: 'MONTHLY',
      purchasedQuantity: 5,
      unitPrice: { amount: '1000000', currency: 'VND' },
      startDate,
      autoRenew: false,
      allowsMidTermReduction: false,
      carrySeats: [],
    }),
  );
  expect(h.codeOf(await h.uploadReport(source.id, report, fields).expect(422))).toBe('USAGE_IMPORT.WORKSPACE_REQUIRED');
});
