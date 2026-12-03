import request from 'supertest';
import { declareApplication, declarePlan, declareSubscription } from '../../support/builders/catalog.builder';
import { Department, Person, RequestHarness } from '../../support/request-harness';

const h = new RequestHarness();
const NO_COMM = { personToPersonMessaging: false, callsOrMeetings: false, mailbox: false };

describe('plan-switch submit, preview & concurrency (integration, PostgreSQL)', () => {
  let dept: Department;
  let head: Person;
  let boss: Person;
  let emp1: Person;
  let emp2: Person;
  let emp3: Person;
  let emp4: Person;
  let planPlus: string;
  let planPlusK1: string;
  let planPlusK1Name: string;
  let planTeam: string;
  let subPlus: string;
  let subPlusK1: string;

  beforeAll(async () => {
    await h.start();
    dept = await h.departmentWithUnit('P-PSW');
    const exec = await h.departmentWithUnit('P-PSX');
    head = await h.staff(dept, 'PSW-H1');
    boss = await h.staff(exec, 'PSX-C1');
    emp1 = await h.staff(dept, 'PSW-E1');
    emp2 = await h.staff(dept, 'PSW-E2');
    emp3 = await h.staff(dept, 'PSW-E3');
    emp4 = await h.staff(dept, 'PSW-E4');
    await h.makeHead(dept, head);
    await h.makeHead(exec, await h.staff(exec, 'PSX-H1'));
    await h.setRole('SPENDING_APPROVER', boss);

    const appId = await declareApplication(h.ctx, h.it1.accessToken, {
      name: h.unique('SwitchApp'),
      kind: 'SAAS',
      vendorName: h.unique('SwitchVendor'),
      dataSensitivity: 'LOW',
      communication: NO_COMM,
    });
    planPlus = await declarePlan(h.ctx, h.it1.accessToken, {
      applicationId: appId,
      name: h.unique('Plus'),
      provisioningType: 'K2',
      pricingModel: 'PER_SEAT',
      controlLevel: 'FULL',
    });
    planPlusK1Name = h.unique('PlusK1');
    planPlusK1 = await declarePlan(h.ctx, h.it1.accessToken, {
      applicationId: appId,
      name: planPlusK1Name,
      provisioningType: 'K1',
      pricingModel: 'PER_SEAT',
      controlLevel: 'FULL',
    });
    planTeam = await declarePlan(h.ctx, h.it1.accessToken, {
      applicationId: appId,
      name: h.unique('Team'),
      provisioningType: 'K2',
      pricingModel: 'PER_SEAT',
      controlLevel: 'FULL',
    });
    subPlus = await declareSubscription(h.ctx, h.it1.accessToken, {
      planId: planPlus,
      kind: 'TERM',
      billingCycle: 'MONTHLY',
      unitPrice: { amount: '500000', currency: 'VND' },
      startDate: '2026-01-05',
      purchasedQuantity: 10,
    });
    await declareSubscription(h.ctx, h.it1.accessToken, {
      planId: planTeam,
      kind: 'TERM',
      billingCycle: 'MONTHLY',
      unitPrice: { amount: '700000', currency: 'VND' },
      startDate: '2026-01-05',
      purchasedQuantity: 10,
    });
    subPlusK1 = await declareSubscription(h.ctx, h.it1.accessToken, {
      planId: planPlusK1,
      kind: 'TERM',
      billingCycle: 'MONTHLY',
      unitPrice: { amount: '500000', currency: 'VND' },
      startDate: '2026-01-05',
      purchasedQuantity: 10,
    });
    await h.written({ subscriptionId: subPlus }, [
      { employee_code: 'PSW-E1', account_identifier: 'psw-e1@acme.vn' },
      { employee_code: 'PSW-E4', account_identifier: 'psw-e4@acme.vn' },
    ]);
    await h.ctx.sql.query(
      `INSERT INTO license_assignments
         (id, organization_id, kind, source, plan_id, subscription_id, employee_id,
          account_identifier, normalized_account_identifier, valid_from, valid_from_basis,
          billing_anchor_on, personal_commitment_months, created_by_app_user_id)
       VALUES
         (gen_random_uuid(), $1, 'PERSONAL', 'BASELINE', $2, $3, $4,
          'psw-e3@acme.vn', 'psw-e3@acme.vn', '2026-01-05'::date, 'ACTUAL',
          '2026-01-05'::date, 1, $5)`,
      [h.seed.organizationId, planPlusK1, subPlusK1, emp3.employeeId, h.it1.appUserId],
    );
  }, 240000);

  afterAll(async () => {
    await h.stop();
  });

  it('AC-1, AC-2, AC-12: blocks without switchFromAssignmentId (409), exposes otherPlansHeld in preview, and accepts valid switch', async () => {
    const refused = await request(h.server())
      .post('/api/v1/access-requests')
      .set(h.as(emp1.account))
      .send({ planId: planTeam, businessReason: 'Need team features', termMonths: 6 });
    expect(refused.status).toBe(409);
    expect(h.codeOf(refused)).toBe('ACCESS_REQUEST.HOLDS_OTHER_PLAN');

    const previewRes = await request(h.server())
      .post('/api/v1/access-requests/preview')
      .set(h.as(emp1.account))
      .send({ planId: planTeam, termMonths: 6 })
      .expect(200);
    const preview = h.dataOf<{
      preview: {
        canSubmit: boolean;
        otherPlansHeld: { assignmentId: string; planId: string }[];
      };
    }>(previewRes).preview;
    expect(preview.canSubmit).toBe(false);
    expect(preview.otherPlansHeld).toHaveLength(1);
    const sourceAssignmentId = preview.otherPlansHeld[0].assignmentId;
    expect(preview.otherPlansHeld[0].planId).toBe(planPlus);

    const createdRes = await request(h.server())
      .post('/api/v1/access-requests')
      .set(h.as(emp1.account))
      .send({
        planId: planTeam,
        businessReason: 'Upgrade from Plus to Team',
        termMonths: 6,
        switchFromAssignmentId: sourceAssignmentId,
      })
      .expect(201);
    const createdId = h.dataOf<{ request: { id: string } }>(createdRes).request.id;

    const detailRes = await request(h.server())
      .get(`/api/v1/access-requests/${createdId}`)
      .set(h.as(emp1.account))
      .expect(200);
    const detail = h.dataOf<{
      request: { planSwitch: { fromAssignmentId: string; fromPlan: { id: string } } | null };
    }>(detailRes).request;
    expect(detail.planSwitch?.fromAssignmentId).toBe(sourceAssignmentId);
    expect(detail.planSwitch?.fromPlan.id).toBe(planPlus);
  });

  it('AC-3: concurrent requests for two plans of the same application yield one 201 and one 409 OTHER_PLAN_REQUEST_OPEN', async () => {
    const [first, second] = await Promise.all([
      request(h.server())
        .post('/api/v1/access-requests')
        .set(h.as(emp2.account))
        .send({ planId: planPlus, businessReason: 'Concurrent Plus request', termMonths: 6 }),
      request(h.server())
        .post('/api/v1/access-requests')
        .set(h.as(emp2.account))
        .send({ planId: planTeam, businessReason: 'Concurrent Team request', termMonths: 6 }),
    ]);

    const statuses = [first.status, second.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);
    const conflict = first.status === 409 ? first : second;
    expect(h.codeOf(conflict)).toBe('ACCESS_REQUEST.OTHER_PLAN_REQUEST_OPEN');
  });

  it('AC-2 (K1): exposes planSwitch.fromPlan.name and non-null fromPaidThroughOn for K1 source right', async () => {
    const { rows } = await h.ctx.sql.query<{ id: string }>(
      `SELECT id FROM license_assignments WHERE employee_id = $1 AND plan_id = $2 AND valid_until IS NULL LIMIT 1`,
      [emp3.employeeId, planPlusK1],
    );
    const k1SourceId = rows[0].id;

    const createdRes = await request(h.server())
      .post('/api/v1/access-requests')
      .set(h.as(emp3.account))
      .send({
        planId: planTeam,
        businessReason: 'Switch from K1 Plus to Team',
        termMonths: 6,
        switchFromAssignmentId: k1SourceId,
      })
      .expect(201);
    const createdId = h.dataOf<{ request: { id: string } }>(createdRes).request.id;

    const detailRes = await request(h.server())
      .get(`/api/v1/access-requests/${createdId}`)
      .set(h.as(emp3.account))
      .expect(200);
    const detail = h.dataOf<{
      request: {
        planSwitch: {
          fromAssignmentId: string;
          fromPlan: { id: string; name: string };
          fromPaidThroughOn: string | null;
        } | null;
      };
    }>(detailRes).request;

    expect(detail.planSwitch?.fromAssignmentId).toBe(k1SourceId);
    expect(detail.planSwitch?.fromPlan.name).toBe(planPlusK1Name);
    expect(detail.planSwitch?.fromPaidThroughOn).not.toBeNull();
  });

  it('AC-7: rejecting a plan-switch request leaves the source Plus right open with 0 revocation tasks', async () => {
    const { rows: seatRows } = await h.ctx.sql.query<{ id: string }>(
      `SELECT id FROM license_assignments WHERE employee_id = $1 AND plan_id = $2 AND valid_until IS NULL LIMIT 1`,
      [emp4.employeeId, planPlus],
    );
    const plusAssignmentId = seatRows[0].id;

    const createdRes = await request(h.server())
      .post('/api/v1/access-requests')
      .set(h.as(emp4.account))
      .send({
        planId: planTeam,
        businessReason: 'Switch request to be rejected',
        termMonths: 6,
        switchFromAssignmentId: plusAssignmentId,
      })
      .expect(201);
    const reqId = h.dataOf<{ request: { id: string } }>(createdRes).request.id;

    await h.decide(reqId, { decision: 'REJECT', reason: 'Keep current plan' }, head.account).expect(200);

    const { rows: afterSeat } = await h.ctx.sql.query<{ valid_until: string | null }>(
      `SELECT valid_until::text FROM license_assignments WHERE id = $1`,
      [plusAssignmentId],
    );
    expect(afterSeat[0]?.valid_until).toBeNull();

    const { rows: revTasks } = await h.ctx.sql.query<{ id: string }>(
      `SELECT id FROM provisioning_tasks WHERE assignment_id = $1 AND kind = 'REVOKE'`,
      [plusAssignmentId],
    );
    expect(revTasks).toHaveLength(0);
  });
});
