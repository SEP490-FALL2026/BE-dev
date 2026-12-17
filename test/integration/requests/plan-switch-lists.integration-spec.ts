import request from 'supertest';
import type { ApiAccount } from '../../support/api-accounts';
import { declareApplication, declarePlan, declareSubscription } from '../../support/builders/catalog.builder';
import { PgRelay } from '../../support/pg-relay';
import { QueryCounter, dataStatements } from '../../support/query-count';
import { SpendHarness, type Unit } from '../../support/spend-harness';

const h = new SpendHarness();
const PREFIX = '/api/v1';
let relay: PgRelay;
let counter: QueryCounter;
let unit: Unit;
let applicationId: string;
let oldPlanId: string;
let oldSubscriptionId: string;
let targetPlanId: string;
let oldPlanName: string;
let sequence = 0;

const read = (path: string, account: ApiAccount, pageSize = 100) =>
  request(h.server()).get(`${PREFIX}${path}`).query({ pageSize }).set(h.as(account)).expect(200);
const itemsOf = (response: request.Response) =>
  h.dataOf<{ items: Array<{ id?: string; requestId?: string; planSwitch: unknown }> }>(response).items;
const declareSwitchPlan = (name: string) =>
  declarePlan(h.ctx, h.it1.accessToken, {
    applicationId,
    name,
    provisioningType: 'K2',
    pricingModel: 'PER_SEAT',
    controlLevel: 'FULL',
  });
const subscribeToPlan = (planId: string) =>
  declareSubscription(h.ctx, h.it1.accessToken, {
    planId,
    kind: 'TERM',
    billingCycle: 'MONTHLY',
    unitPrice: { amount: '500000', currency: 'VND' },
    startDate: '2026-01-05',
    purchasedQuantity: 24,
  });

beforeAll(async () => {
  await h.start({
    appDatabaseUrl: async (directUrl) => {
      const url = new URL(directUrl);
      relay = await PgRelay.start(url.hostname, Number(url.port || 5432));
      url.port = String(relay.port);
      return url.toString();
    },
  });
  counter = QueryCounter.on(relay);
  await h.withApprover();
  unit = await h.departmentWithHead('P-D3-R6');
  await h.setItAdminInCharge(unit.department, { employeeId: h.it1.employeeId, account: h.it1 });
  await h.budgetFor(unit, { total: 100_000_000 });
  applicationId = await declareApplication(h.ctx, h.it1.accessToken, {
    name: h.unique('SwitchLists'),
    kind: 'SAAS',
    vendorName: h.unique('SwitchListsVendor'),
    dataSensitivity: 'LOW',
    communication: { personToPersonMessaging: false, callsOrMeetings: false, mailbox: false },
  });
  oldPlanName = h.unique('Original plan');
  oldPlanId = await declareSwitchPlan(oldPlanName);
  oldSubscriptionId = await subscribeToPlan(oldPlanId);
}, 240_000);

beforeEach(async () => {
  targetPlanId = await declareSwitchPlan(h.unique('Replacement plan'));
  await subscribeToPlan(targetPlanId);
});

afterAll(async () => {
  await h.stop();
  await relay?.stop();
});

async function sendSwitch() {
  const name = `D3-R6-U${++sequence}`;
  const employee = await h.staff(unit.department, name);
  await h.written({ subscriptionId: oldSubscriptionId }, [
    { employee_code: name, account_identifier: `${name.toLowerCase()}@acme.vn` },
  ]);
  const { rows } = await h.ctx.sql.query<{ id: string }>(
    'SELECT id FROM license_assignments WHERE employee_id = $1 AND plan_id = $2 AND valid_until IS NULL',
    [employee.employeeId, oldPlanId],
  );
  expect(rows).toHaveLength(1);
  const fromAssignmentId = rows[0].id;
  const sent = await h.sent(employee, targetPlanId, { switchFromAssignmentId: fromAssignmentId, termMonths: 1 });
  return { id: sent.id, employee, brief: { fromAssignmentId, fromPlan: { id: oldPlanId, name: oldPlanName } } };
}

async function approveSwitch(id: string) {
  await h.decide(id, { decision: 'APPROVE' }, unit.head.account).expect(200);
  await h.setPayments(id, { amount: 500_000 });
  await h.sendOn([id], unit.head.account).expect(201);
}

it('VD-28 shows the plan switch in all four lists and null on an ordinary request', async () => {
  const change = await sendSwitch();
  const ordinary = await h.sent(unit.member, targetPlanId, { termMonths: 1 });
  const need = itemsOf(await read('/need-decisions', unit.head.account));
  expect(need.find((item) => item.requestId === change.id)?.planSwitch).toEqual(change.brief);
  expect(need.find((item) => item.requestId === ordinary.id)?.planSwitch).toBeNull();
  await h.decide(ordinary.id, { decision: 'REJECT', reason: 'Không cần cấp' }, unit.head.account).expect(200);
  const mine = itemsOf(await read('/me/access-requests', change.employee.account));
  expect(mine.find((item) => (item.id ?? item.requestId) === change.id)?.planSwitch).toEqual(change.brief);
  await approveSwitch(change.id);
  const spend = itemsOf(await read('/spend-approvals', h.boss.account));
  expect(spend.find((item) => item.requestId === change.id)?.planSwitch).toEqual(change.brief);
  await h.decideSpend(change.id, { decision: 'APPROVE' }, h.boss.account).expect(200);
  const grant = itemsOf(await read('/grant-queue', h.it1));
  expect(grant.find((item) => item.requestId === change.id)?.planSwitch).toEqual(change.brief);
});

it('VD-29 uses the same number of SQL statements for one and ten switch requests', async () => {
  const sendToGrant = async () => {
    const change = await sendSwitch();
    await approveSwitch(change.id);
    await h.decideSpend(change.id, { decision: 'APPROVE' }, h.boss.account).expect(200);
  };
  const readGrants = () =>
    request(h.server()).get(`${PREFIX}/grant-queue`).query({ planId: targetPlanId, pageSize: 20 }).set(h.as(h.it1));
  await sendToGrant();
  const one = await counter.run(() => readGrants().expect(200));
  for (let index = 1; index < 10; index += 1) await sendToGrant();
  const ten = await counter.run(() => readGrants().expect(200));
  expect(itemsOf(one.result).filter((item) => item.planSwitch)).toHaveLength(1);
  expect(itemsOf(ten.result).filter((item) => item.planSwitch)).toHaveLength(10);
  expect(dataStatements(ten.statements)).toHaveLength(dataStatements(one.statements).length);
}, 120_000);
