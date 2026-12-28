import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { addDays } from '../../../src/core/business-date';
import { addMonths } from '../../../src/core/fiscal-year';
import { GroupHarness } from '../../support/group-harness';
import { declarePlan } from '../../support/builders/catalog.builder';
import { pretendBusinessToday } from '../../support/pretend-today';

const h = new GroupHarness();
const M = 1_000_000;

describe('Slice H3 & H5 (#19): legacy annual K1 blocks and cost.termCutAt (integration)', () => {
  let k1AnnualApp: string;
  let k1AnnualPlan: string;
  let k1SubId: string;
  let unit: Awaited<ReturnType<GroupHarness['departmentWithHead']>>;

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
    unit = await h.departmentWithHead('P-H3');
    await h.setItAdminInCharge(unit.department, { employeeId: h.it1.employeeId, account: h.it1 });
    await h.budgetFor(unit, { total: 200 * M });

    k1SubId = await h.subscription(20, 'K1');
    k1AnnualPlan = await h.planOf(k1SubId);
    k1AnnualApp = (
      await h.ctx.sql.query<{ application_id: string }>(`SELECT application_id FROM plans WHERE id = $1`, [
        k1AnnualPlan,
      ])
    ).rows[0].application_id;
    await h.ctx.sql.query(`UPDATE plans SET reference_commitment_months = 12 WHERE id = $1`, [k1AnnualPlan]);
  }, 240000);

  afterAll(async () => {
    await h.stop();
  });

  afterEach(() => jest.restoreAllMocks());

  it('VD-H3 & H3d: hides legacy K1 annual plan & sole app, rejects new preview/submit/group with 409 and ticket with 422 PLAN_NOT_OFFERED', async () => {
    const emp = await h.staff(unit.department, 'H3-U1');

    const apps = h.dataOf<{ items: { id: string }[] }>(
      await request(h.server())
        .get('/api/v1/requestable-applications')
        .query({ pageSize: 100 })
        .set(h.as(emp.account))
        .expect(200),
    );
    expect(apps.items.map((a) => a.id)).not.toContain(k1AnnualApp);

    const plans = h.dataOf<{ items: { id: string }[] }>(
      await request(h.server())
        .get('/api/v1/requestable-plans')
        .query({ pageSize: 100 })
        .set(h.as(emp.account))
        .expect(200),
    );
    expect(plans.items.map((p) => p.id)).not.toContain(k1AnnualPlan);
    await request(h.server()).get(`/api/v1/requestable-plans/${k1AnnualPlan}`).set(h.as(emp.account)).expect(404);

    const prev = await request(h.server())
      .post('/api/v1/access-requests/preview')
      .set(h.as(emp.account))
      .send({ planId: k1AnnualPlan, termMonths: 12 })
      .expect(409);
    expect(h.codeOf(prev)).toBe('ACCESS_REQUEST.PLAN_NOT_OFFERED');

    const sub = await h
      .submit({ planId: k1AnnualPlan, termMonths: 12, businessReason: 'Need' }, emp.account)
      .expect(409);
    expect(h.codeOf(sub)).toBe('ACCESS_REQUEST.PLAN_NOT_OFFERED');

    const emp2 = await h.staff(unit.department, 'H3-U2');
    const grp = await h
      .checkGroup(
        {
          planId: k1AnnualPlan,
          lines: [{ employeeId: emp.employeeId }, { employeeId: emp2.employeeId }],
          termMonths: 12,
          businessReason: 'Grp',
        },
        unit.head.account,
      )
      .expect(409);
    expect(h.codeOf(grp)).toBe('ACCESS_REQUEST.PLAN_NOT_OFFERED');

    const ticketRes = await request(h.server())
      .post('/api/v1/request-tickets')
      .set(h.as(emp.account))
      .send({
        items: [
          { planId: await h.plan('K1'), businessReason: 'Valid', termMonths: 1 },
          { planId: k1AnnualPlan, businessReason: 'Legacy', termMonths: 12 },
        ],
      })
      .expect(422);
    expect(h.codeOf(ticketRes)).toBe('REQUEST_TICKET.ITEMS_REFUSED');
    expect(h.detailsOf(ticketRes)).toEqual({
      items: [{ position: 2, planId: k1AnnualPlan, reason: 'PLAN_NOT_OFFERED' }],
    });
  });

  it('VD-H3b, H3f, H3e, H3c: allows in-window renewal and historical resubmission, blocks post-expiry renewal and K1->K2 switch with open grant', async () => {
    const lan = await h.staff(unit.department, 'H3-LAN');
    const today = h.today();
    const expectedEnd = addDays(today, 10);
    const openGrantId = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO license_assignments
         (id, organization_id, kind, source, plan_id, subscription_id, employee_id, account_identifier,
          normalized_account_identifier, reason, cost_center_id, owning_department_id, valid_from,
          valid_from_basis, granted_on, expected_end_date, personal_commitment_months, billing_anchor_on,
          created_by_app_user_id)
       VALUES ($1, $2, 'PERSONAL', 'REQUEST', $3, $4, $5, 'lan@acme.vn', 'lan@acme.vn', 'Legacy annual K1',
               NULL, $6, $7::date, 'ACTUAL', $7::date, $8::date, 12, $7::date, $9)`,
      [
        openGrantId,
        h.seed.organizationId,
        k1AnnualPlan,
        k1SubId,
        lan.employeeId,
        unit.department.id,
        today,
        expectedEnd,
        h.it1.appUserId,
      ],
    );

    // VD-H3c: while grant valid_until > today (2026-12-21 when today = 2026-12-10), block switch K1 -> K2; when valid_until = today, allow.
    pretendBusinessToday(h.ctx.app, '2026-12-10');
    const blockedSwitchPlan = await declarePlan(h.ctx, h.it1.accessToken, {
      applicationId: k1AnnualApp,
      name: 'Annual H3c Blocked',
      provisioningType: 'K1',
      pricingModel: 'PER_SEAT',
      controlLevel: 'FULL',
      referenceCommitmentMonths: 1,
      referencePrice: { amount: '500000', currency: 'VND' },
    });
    const freeSwitchPlan = await declarePlan(h.ctx, h.it1.accessToken, {
      applicationId: k1AnnualApp,
      name: 'Annual H3c Ended',
      provisioningType: 'K1',
      pricingModel: 'PER_SEAT',
      controlLevel: 'FULL',
      referenceCommitmentMonths: 1,
      referencePrice: { amount: '500000', currency: 'VND' },
    });
    await h.ctx.sql.query(`UPDATE plans SET reference_commitment_months = 12 WHERE id = ANY($1::uuid[])`, [
      [blockedSwitchPlan, freeSwitchPlan],
    ]);
    await h.ctx.sql.query(
      `INSERT INTO license_assignments
         (id, organization_id, kind, source, plan_id, subscription_id, employee_id, account_identifier,
          normalized_account_identifier, reason, cost_center_id, owning_department_id, valid_from,
          valid_from_basis, granted_on, expected_end_date, valid_until, personal_commitment_months, billing_anchor_on,
          created_by_app_user_id)
       VALUES ($1, $2, 'PERSONAL', 'REQUEST', $3, NULL, $4, 'h3c-1', 'h3c-1', 'R', NULL, $5, '2026-01-01', 'ACTUAL', '2026-01-01', '2026-12-31', '2026-12-21', 12, '2026-01-01', $6),
              ($7, $2, 'PERSONAL', 'REQUEST', $8, NULL, $4, 'h3c-2', 'h3c-2', 'R', NULL, $5, '2026-01-01', 'ACTUAL', '2026-01-01', '2026-12-31', '2026-12-10', 12, '2026-01-01', $6)`,
      [
        randomUUID(),
        h.seed.organizationId,
        blockedSwitchPlan,
        lan.employeeId,
        unit.department.id,
        h.it1.appUserId,
        randomUUID(),
        freeSwitchPlan,
      ],
    );
    const blockedRes = await request(h.server())
      .patch(`/api/v1/plans/${blockedSwitchPlan}`)
      .set(h.as(h.it1))
      .send({ provisioningType: 'K2', tier: 'Team', referenceCommitmentMonths: 1 })
      .expect(409);
    expect(h.codeOf(blockedRes)).toBe('PLAN.K1_ANNUAL_HAS_RUNNING_GRANTS');

    await request(h.server())
      .patch(`/api/v1/plans/${freeSwitchPlan}`)
      .set(h.as(h.it1))
      .send({ provisioningType: 'K2', tier: 'Team', referenceCommitmentMonths: 1 })
      .expect(200);
    jest.restoreAllMocks();

    // VD-H3b: inside 30-day window -> renewal succeeds (201).
    const renewed = await request(h.server())
      .post('/api/v1/access-requests/renewals')
      .set(h.as(lan.account))
      .send({ assignmentId: openGrantId, extensionMonths: 12, businessReason: 'Continue annual seat' })
      .expect(201);
    expect(h.dataOf<{ outcome: string }>(renewed).outcome).toBe('RENEWAL_REQUESTED');

    // VD-H3f: ended seat (expectedEndDate < today) -> becomes new request -> 409 PLAN_NOT_OFFERED.
    const expiredId = randomUUID();
    const expiredHolder = await h.staff(unit.department, 'H3-EXP');
    const pastEnd = addDays(today, -2);
    await h.ctx.sql.query(
      `INSERT INTO license_assignments
         (id, organization_id, kind, source, plan_id, subscription_id, employee_id, account_identifier,
          normalized_account_identifier, reason, cost_center_id, owning_department_id, valid_from,
          valid_from_basis, granted_on, expected_end_date, personal_commitment_months, billing_anchor_on,
          created_by_app_user_id)
       VALUES ($1, $2, 'PERSONAL', 'REQUEST', $3, $4, $5, 'exp@acme.vn', 'exp@acme.vn', 'Expired',
               NULL, $6, $7::date, 'ACTUAL', $7::date, $8::date, 12, $7::date, $9)`,
      [
        expiredId,
        h.seed.organizationId,
        k1AnnualPlan,
        k1SubId,
        expiredHolder.employeeId,
        unit.department.id,
        addDays(today, -30),
        pastEnd,
        h.it1.appUserId,
      ],
    );
    const lateRenew = await request(h.server())
      .post('/api/v1/access-requests/renewals')
      .set(h.as(expiredHolder.account))
      .send({ assignmentId: expiredId, extensionMonths: 12, businessReason: 'Too late' })
      .expect(409);
    expect(h.codeOf(lateRenew)).toBe('ACCESS_REQUEST.PLAN_NOT_OFFERED');

    // VD-H3e: previously submitted request for K1 annual returned for revision can still be resubmitted.
    const resubHolder = await h.staff(unit.department, 'H3-RESUB');
    await h.ctx.sql.query(`UPDATE plans SET reference_commitment_months = 1 WHERE id = $1`, [k1AnnualPlan]);
    const sent = await h.sent(resubHolder, k1AnnualPlan, { termMonths: 12 });
    await h.decide(sent.id, { decision: 'RETURN', reason: 'Clarify reason' }, unit.head.account).expect(200);
    await h.ctx.sql.query(`UPDATE plans SET reference_commitment_months = 12 WHERE id = $1`, [k1AnnualPlan]);
    await request(h.server())
      .post(`/api/v1/access-requests/${sent.id}/resubmission`)
      .set(h.as(resubHolder.account))
      .send({ replyNote: 'Updated business reason' })
      .expect(200);
  });

  it('VD-H5 & VD-H5b: computes cost.termCutAt with termRunWithFlagOf on real approved/granted requests', async () => {
    const k2Sub5 = await h.subscription(10, 'K2');
    const k2Plan = await h.planOf(k2Sub5);
    const start = h.today();
    const cutBeforeEnd = addDays(addMonths(start, 1), 2);
    const afterEnd = addMonths(start, 3);
    const contractor = await h.staff(unit.department, 'H5-CON');
    const contractorId = contractor.employeeId;
    const contractorAcc = contractor.account;
    await h.ctx.sql.query(
      `UPDATE employees SET contract_end_date = $2::date, employment_type = 'INTERN' WHERE id = $1`,
      [contractorId, cutBeforeEnd],
    );

    const prev5 = h.dataOf<{ preview: { cost: { termCutAt: string | null } } }>(
      await request(h.server())
        .post('/api/v1/access-requests/preview')
        .set(h.as(contractorAcc))
        .send({ planId: k2Plan, termMonths: 2 })
        .expect(200),
    );
    expect(prev5.preview.cost.termCutAt).toBe(cutBeforeEnd);

    const req5 = await h.sent(contractor, k2Plan, { termMonths: 2 });
    await h.decide(req5.id, { decision: 'APPROVE' }, unit.head.account).expect(200);
    await h.sendOn([req5.id], unit.head.account).expect(201);
    await h.decideSpend(req5.id, { decision: 'APPROVE' }, h.boss.account).expect(200);
    const det5Cut = h.dataOf<{ request: { cost: { termCutAt: string | null } } }>(
      await h.fetch(req5.id, contractorAcc).expect(200),
    );
    expect(det5Cut.request.cost.termCutAt).toBe(cutBeforeEnd);

    await h.ctx.sql.query(`UPDATE employees SET contract_end_date = $2::date WHERE id = $1`, [contractorId, afterEnd]);
    const det5NoCut = h.dataOf<{ request: { cost: { termCutAt: string | null } } }>(
      await h.fetch(req5.id, contractorAcc).expect(200),
    );
    expect(det5NoCut.request.cost.termCutAt).toBeNull();

    // VD-H5b: termUntilYearEnd = true, submitted 15/11, granted 10/12, contract ends 15/01/(year+1) -> null.
    const nextEnd = `${h.year + 1}-01-15`;
    await h.ctx.sql.query(`UPDATE employees SET hire_date = $2::date WHERE id = ANY($1::uuid[])`, [
      [unit.head.employeeId, contractorId],
      `${h.year}-01-01`,
    ]);
    await h.ctx.sql.query(`UPDATE employees SET contract_end_date = $2::date WHERE id = $1`, [contractorId, nextEnd]);
    await h.ctx.sql.query(`UPDATE employee_placements SET valid_from = $2::date WHERE department_id = $1`, [
      unit.department.id,
      `${h.year}-01-01`,
    ]);
    await h.ctx.sql.query(`UPDATE department_head_periods SET valid_from = $2::date WHERE department_id = $1`, [
      unit.department.id,
      `${h.year}-01-01`,
    ]);
    const k2Sub = await h.subscription(10, 'K2');
    pretendBusinessToday(h.ctx.app, `${h.year}-11-15`);
    const req5b = await h.sent(contractor, await h.planOf(k2Sub));
    await h.decide(req5b.id, { decision: 'APPROVE' }, unit.head.account).expect(200);
    await h.sendOn([req5b.id], unit.head.account).expect(201);
    await h.decideSpend(req5b.id, { decision: 'APPROVE' }, h.boss.account).expect(200);
    await h.ctx.sql.query(`UPDATE access_requests SET submitted_at = $2::timestamptz WHERE id = $1`, [
      req5b.id,
      `${h.year}-11-15T04:00:00Z`,
    ]);
    pretendBusinessToday(h.ctx.app, `${h.year}-12-10`);
    const task5b = h.dataOf<{ task: { id: string } }>(
      await h.grant({ requestId: req5b.id, subscriptionId: k2Sub }).expect(201),
    ).task;
    await h.claim(task5b.id).expect(200);
    await h.complete(task5b.id, { evidence: 'Granted for H5b' }, h.it1).expect(200);
    const det5b = h.dataOf<{ request: { cost: { termCutAt: string | null } } }>(
      await h.fetch(req5b.id, contractorAcc).expect(200),
    );
    expect(det5b.request.cost.termCutAt).toBeNull();
  });
});
