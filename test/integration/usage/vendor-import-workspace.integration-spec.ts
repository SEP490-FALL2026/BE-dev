import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { declareSubscription } from '../../support/builders/catalog.builder';
import { pretendBusinessToday } from '../../support/pretend-today';
import { EVENT_SOURCE, UsageHarness } from '../../support/vendor-usage-harness';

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

it('VD-I3 persists the default or explicitly selected workspace and rejects foreign workspaces', async () => {
  const { applicationId, planId, subscriptionId } = await h.usageApp();
  const source = await h.source(applicationId, EVENT_SOURCE);
  const report = h.report(['email', 'day', 'event'], [['a@acme.vn', today, 'open']]);
  const first = await h.previewReport(source.id, report);
  expect(typeof first.workspace?.id).toBe('string');
  expect(typeof first.workspace?.name).toBe('string');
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
  await declareSubscription(h.ctx, h.it1.accessToken, {
    planId,
    workspaceId: secondId,
    kind: 'TERM',
    unitPrice: { amount: '1000000', currency: 'VND' },
    billingCycle: 'MONTHLY',
    startDate: today,
    purchasedQuantity: 5,
  });

  expect(h.codeOf(await h.uploadReport(source.id, report).expect(422))).toBe('USAGE_IMPORT.WORKSPACE_REQUIRED');
  expect(h.codeOf(await h.uploadReport(source.id, report, { workspaceId: randomUUID() }).expect(422))).toBe(
    'USAGE_IMPORT.WORKSPACE_MISMATCH',
  );
  const second = await h.previewReport(source.id, report, { workspaceId: secondId });
  expect(second.workspace).toEqual({ id: secondId, name: 'Second workspace' });
  const detail = await request(h.server()).get(`/api/v1/usage-imports/${second.id}`).set(h.as(h.it1)).expect(200);
  expect(h.dataOf(detail)).toMatchObject({ workspace: second.workspace });

  const initial = await h.confirmReport(first.id, first.previewVersion, { notice: 'SYSTEM_SENT' }).expect(200);
  expect(h.dataOf(initial)).toMatchObject({ import: { workspace: first.workspace } });
  const confirmed = await h.confirmReport(second.id, second.previewVersion).expect(200);
  expect(h.dataOf(confirmed)).toMatchObject({ import: { workspace: second.workspace, result: { daysSuperseded: 0 } } });
  const history = await request(h.server())
    .get('/api/v1/usage-imports')
    .query({ sourceId: source.id })
    .set(h.as(h.it1))
    .expect(200);
  const items = h.dataOf<{ items: { id: string; workspace: unknown }[] }>(history).items;
  expect(items.find(({ id }) => id === first.id)?.workspace).toEqual(first.workspace);
  expect(items.find(({ id }) => id === second.id)?.workspace).toEqual(second.workspace);
});
