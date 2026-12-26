import request from 'supertest';
import { grantStageOf } from '../../../src/modules/requests/grant-stage/grant-stage.policy';
import { OffboardingHarness } from '../../support/offboarding-harness';
import { dayOfTestYear, pretendBusinessToday } from '../../support/pretend-today';

const h = new OffboardingHarness();
const M = 1_000_000;

interface OpenRequestWire {
  requestId: string;
  type: string;
  state: string;
  line: boolean;
  grantStage: 'NOT_APPROVED' | 'WAITING_GRANT' | 'GRANTING' | 'DONE';
}

interface TransferPreviewWire {
  openRequestsToCancel: OpenRequestWire[];
  provisioningInFlight: OpenRequestWire[];
  grantSummary: {
    notApproved: number;
    waitingGrant: number;
    granting: number;
    willCancel: number;
    itCheck: number;
  };
}

interface GrantQueueWire {
  items: { requestId: string; type: string; state: 'WAITING' | 'EXECUTING' | 'DONE' }[];
  pagination: { totalItems: number };
}

describe('transfer preview grantStage & grantSummary vs IT grant queue (SPEC 1.7 §4.5, VD-45, VD-46)', () => {
  const setDay = (day: string) => {
    pretendBusinessToday(h.ctx.app, day);
    jest.spyOn(h, 'today').mockReturnValue(day);
  };

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
  }, 300_000);

  afterAll(async () => {
    jest.restoreAllMocks();
    await h.stop();
  });

  const makePlan = async () => {
    const subscriptionId = await h.subscription(20, 'K2');
    await h.ctx.sql.query(`UPDATE subscriptions SET start_date = $2::date, end_date = $3::date WHERE id = $1`, [
      subscriptionId,
      dayOfTestYear('01-01', h.year),
      dayOfTestYear('12-31', h.next),
    ]);
    return { subscriptionId, planId: await h.planOf(subscriptionId) };
  };

  it('VD-45 & VD-46: computes grantStage & grantSummary for A,B,C,D,E and matches IT grant queue WAITING=2 (no RENEWAL) & EXECUTING=1', async () => {
    setDay(dayOfTestYear('12-01', h.year));
    const u = await h.departmentWithHead('TGS-45');
    const dest = await h.departmentWithHead('TGS-45-DEST');
    await h.setItAdminInCharge(u.department, { employeeId: h.it1.employeeId, account: h.it1 });
    await h.budgetFor(u, { total: 500 * M, year: h.year });
    await h.budgetFor(u, { total: 500 * M, year: h.next });
    await h.ctx.sql.query(`UPDATE employees SET hire_date = '2025-01-01' WHERE id = ANY($1::uuid[])`, [
      [u.head.employeeId, u.member.employeeId],
    ]);
    await h.ctx.sql.query(`UPDATE employee_placements SET valid_from = '2025-01-01' WHERE department_id = $1`, [
      u.department.id,
    ]);
    await h.ctx.sql.query(`UPDATE department_head_periods SET valid_from = '2025-01-01' WHERE department_id = $1`, [
      u.department.id,
    ]);

    const [pA, pB, pC, pD, pE] = await Promise.all([makePlan(), makePlan(), makePlan(), makePlan(), makePlan()]);

    const approveGrant = async (planId: string) => {
      const sent = await h.sent(u.member, planId, { termMonths: 1 });
      await h.decide(sent.id, { decision: 'APPROVE' }, u.head.account).expect(200);
      await h.sendOn([sent.id], u.head.account).expect(201);
      await h.decideSpend(sent.id, { decision: 'APPROVE' }, h.boss.account).expect(200);
      return sent.id;
    };

    // A, B: 2 GRANT AWAITING_EXECUTION
    const reqA = await approveGrant(pA.planId);
    const reqB = await approveGrant(pB.planId);

    // C: 1 GRANT EXECUTING (provisioning task opened + claimed)
    const reqC = await approveGrant(pC.planId);
    const taskC = h.dataOf<{ task: { id: string } }>(
      await h.grant({ requestId: reqC, subscriptionId: pC.subscriptionId }).expect(201),
    ).task;
    await h.claim(taskC.id).expect(200);

    // D: 1 GRANT PENDING (waiting for department head)
    const reqD = (await h.sent(u.member, pD.planId, { termMonths: 1 })).id;

    // E: 1 RENEWAL AWAITING_EXECUTION (grant a seat ending on December 31, renew on December 15, approve spend)
    const baseForE = await approveGrant(pE.planId);
    const baseTask = h.dataOf<{ task: { id: string } }>(
      await h.grant({ requestId: baseForE, subscriptionId: pE.subscriptionId }).expect(201),
    ).task;
    await h.claim(baseTask.id).expect(200);
    await h.complete(baseTask.id, { evidence: 'Granted base seat' }).expect(200);
    const asgnE = (
      await h.ctx.sql.query<{ assignment_id: string }>('SELECT assignment_id FROM provisioning_tasks WHERE id = $1', [
        baseTask.id,
      ])
    ).rows[0].assignment_id;

    setDay(dayOfTestYear('12-15', h.year));
    const reqE = h.dataOf<{ request: { id: string } }>(
      await request(h.server())
        .post('/api/v1/access-requests/renewals')
        .set(h.as(u.member.account))
        .send({ assignmentId: asgnE, extensionMonths: 3, businessReason: 'Continue next year' })
        .expect(201),
    ).request.id;
    await h.decide(reqE, { decision: 'APPROVE' }, u.head.account).expect(200);
    await h.sendOn([reqE], u.head.account).expect(201);
    await h.decideSpend(reqE, { decision: 'APPROVE' }, h.boss.account).expect(200);

    // VD-45: preview transfer
    const preview = h.dataOf<TransferPreviewWire>(
      await request(h.server())
        .post('/api/v1/department-transfers/preview')
        .set(h.as(h.sa))
        .send({
          employeeId: u.member.employeeId,
          toDepartmentId: dest.department.id,
          effectiveOn: dayOfTestYear('12-18', h.year),
          groundsNote: h.groundsNote,
        })
        .expect(200),
    );

    expect(preview.openRequestsToCancel.map((item) => item.requestId).sort()).toEqual([reqA, reqB, reqD, reqE].sort());
    expect(preview.provisioningInFlight.map((item) => item.requestId).sort()).toEqual([reqC].sort());

    const byId = new Map(
      [...preview.openRequestsToCancel, ...preview.provisioningInFlight].map((item) => [item.requestId, item]),
    );
    expect(byId.get(reqA)?.grantStage).toBe('WAITING_GRANT');
    expect(byId.get(reqB)?.grantStage).toBe('WAITING_GRANT');
    expect(byId.get(reqC)?.grantStage).toBe('GRANTING');
    expect(byId.get(reqD)?.grantStage).toBe('NOT_APPROVED');
    expect(byId.get(reqE)?.grantStage).toBe('WAITING_GRANT');

    expect(preview.grantSummary).toEqual({
      notApproved: 1,
      waitingGrant: 3,
      granting: 1,
      willCancel: 4,
      itCheck: 1,
    });

    // VD-46: IT grant queue for the same employee: WAITING = 2 (A, B; no RENEWAL), EXECUTING = 1 (C)
    const waiting = h.dataOf<GrantQueueWire>(
      await request(h.server())
        .get('/api/v1/grant-queue')
        .query({ beneficiaryEmployeeId: u.member.employeeId, state: 'WAITING' })
        .set(h.as(h.it1))
        .expect(200),
    );
    const executing = h.dataOf<GrantQueueWire>(
      await request(h.server())
        .get('/api/v1/grant-queue')
        .query({ beneficiaryEmployeeId: u.member.employeeId, state: 'EXECUTING' })
        .set(h.as(h.it1))
        .expect(200),
    );

    expect(waiting.pagination.totalItems).toBe(2);
    expect(waiting.items.map((item) => item.requestId).sort()).toEqual([reqA, reqB].sort());
    expect(executing.pagination.totalItems).toBe(1);
    expect(executing.items.map((item) => item.requestId)).toEqual([reqC]);

    // Same rule table agreement
    expect(grantStageOf({ type: 'GRANT', requestState: 'AWAITING_EXECUTION' })).toBe('WAITING_GRANT');
    expect(grantStageOf({ type: 'GRANT', requestState: 'EXECUTING' })).toBe('GRANTING');
  }, 240_000);
});
