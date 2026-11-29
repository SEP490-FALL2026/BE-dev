import request from 'supertest';
import { assignmentIdOf, importSeats } from '../../support/builders/seat.builder';
import type { ApiAccount } from '../../support/api-accounts';
import type { Person } from '../../support/request-harness';
import type { Unit } from '../../support/spend-harness';
import { StatusHarness } from '../../support/status-harness';

const h = new StatusHarness();
const M = 1_000_000;
const SUMMARY = '/api/v1/access-request-timing-summary';

interface SummaryData {
  window: { from: string; to: string };
  counted: number;
  medianTotalSeconds: number | null;
  medianApprovalSeconds: number | null;
  medianGrantSeconds: number | null;
  excludedHeadWaitSeconds: number;
  unclosedWaits: number;
  requesterBecameHeadSteps: number;
  renewals: { count: number; medianApprovalSeconds: number | null };
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('KPI-2 GET /api/v1/access-request-timing-summary (integration, real PostgreSQL)', () => {
  let subscriptionId: string;
  let plan: string;
  let renewalSub: string;
  let counter = 0;

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
    subscriptionId = await h.subscription(20);
    plan = await h.planOf(subscriptionId);
    await h
      .declareTaxProfile((await h.vendorOf(plan)).id, [{ taxType: 'GTGT', ratePercent: '10', deductible: true }])
      .expect(200);
    renewalSub = await h.subscription(20, 'K2');
    const renewalPlan = await h.planOf(renewalSub);
    await h
      .declareTaxProfile((await h.vendorOf(renewalPlan)).id, [{ taxType: 'GTGT', ratePercent: '10', deductible: true }])
      .expect(200);
  }, 240000);

  afterAll(async () => {
    await h.stop();
  });

  const makeUnit = async (): Promise<Unit> => {
    counter += 1;
    const u = await h.departmentWithHead(`P-K2-${counter}`);
    await h.setItAdminInCharge(u.department, { employeeId: h.it1.employeeId, account: h.it1 });
    await h.budgetFor(u, { total: 200 * M, held: 0, spent: 0 });
    return u;
  };

  const completeGrantFromApproved = async (id: string, subId = subscriptionId) => {
    const taskId = h.dataOf<{ task: { id: string } }>(
      await h.grant({ requestId: id, subscriptionId: subId }).expect(201),
    ).task.id;
    await h.claim(taskId).expect(200);
    await h.complete(taskId, { evidence: 'Granted for KPI-2 test' }).expect(200);
  };

  const completePaidRequest = async (u: Unit): Promise<string> => {
    const id = await h.waitingForApprover(u, plan, { amount: 5 * M });
    await h.decideSpend(id, { decision: 'APPROVE' }, h.boss.account).expect(200);
    await completeGrantFromApproved(id);
    return id;
  };

  const getSummary = async (query: string, bearerToken = h.admin): Promise<SummaryData> =>
    h.dataOf<SummaryData>(
      await request(h.server())
        .get(`${SUMMARY}?${query}`)
        .set({ Authorization: `Bearer ${bearerToken}` })
        .expect(200),
    );

  const timingsOf = async (id: string) =>
    h.dataOf<{ timings: { approvalSeconds: number | null; totalSeconds: number | null } }>(
      await h.timings(id, h.it1).expect(200),
    ).timings;

  const setDuration = async (id: string, totalSec: number) => {
    await h.ctx.sql.query(
      `UPDATE access_requests
          SET submitted_at = grant_completed_at - make_interval(secs => $2::int)
        WHERE id = $1`,
      [id, totalSec],
    );
  };

  const seatOf = async (person: Person, subId: string, expectedEndDate: string): Promise<string> => {
    const { rows } = await h.ctx.sql.query<{ employee_code: string }>(
      `SELECT employee_code FROM employees WHERE id = $1`,
      [person.employeeId],
    );
    const code = rows[0].employee_code;
    await importSeats(
      h.ctx,
      h.it1.accessToken,
      { subscriptionId: subId },
      h.file([
        {
          employee_code: code,
          account_identifier: `${code.toLowerCase()}@acme.vn`,
          granted_on: h.today(),
          expected_end_date: expectedEndDate,
        },
      ]),
    );
    const found = await assignmentIdOf(h.ctx, { subscriptionId: subId }, person.employeeId);
    if (!found) throw new Error(`missing seat for ${code}`);
    return found;
  };

  const finishSpendAndGrant = async (id: string, account: ApiAccount) => {
    await h.setPayments(id, { amount: 5 * M });
    await h.sendOn([id], account).expect(201);
    await h.decideSpend(id, { decision: 'APPROVE' }, h.boss.account).expect(200);
    await completeGrantFromApproved(id);
  };

  it('computes A median (100/200/400 -> 200), excludes E incomplete, enforces F 367-day 422 & G 403', async () => {
    const u = await makeUnit();
    const today = h.today();
    const m2 = await h.staff(u.department, `K2-A2-${counter}`);
    const m3 = await h.staff(u.department, `K2-A3-${counter}`);
    const m4 = await h.staff(u.department, `K2-A4-${counter}`);

    const r1 = await completePaidRequest(u);
    const r2 = await completePaidRequest({ ...u, member: m2 });
    const r3 = await completePaidRequest({ ...u, member: m3 });
    await setDuration(r1, 100);
    await setDuration(r2, 400);
    await setDuration(r3, 200);

    // Incomplete grant (E): claimed but not completed
    const openId = await h.waitingForApprover({ ...u, member: m4 }, plan, { amount: 5 * M });
    await h.decideSpend(openId, { decision: 'APPROVE' }, h.boss.account).expect(200);
    const openTaskId = h.dataOf<{ task: { id: string } }>(
      await h.grant({ requestId: openId, subscriptionId }).expect(201),
    ).task.id;
    await h.claim(openTaskId).expect(200);

    const summary = await getSummary(`from=${today}&to=${today}&departmentId=${u.department.id}`);
    expect(summary.counted).toBe(3);
    expect(summary.medianTotalSeconds).toBe(200);
    expect(summary.excludedHeadWaitSeconds).toBe(0);
    expect(summary.unclosedWaits).toBe(0);
    expect(summary.requesterBecameHeadSteps).toBe(0);

    const itAdmin = await request(h.server()).get(`${SUMMARY}?from=${today}&to=${today}`).set(h.as(h.it1)).expect(403);
    expect(h.codeOf(itAdmin)).toBe('AUTHORIZATION.FORBIDDEN');

    const badWindow = await request(h.server())
      .get(`${SUMMARY}?from=2026-01-01&to=2027-01-03`)
      .set({ Authorization: `Bearer ${h.admin}` })
      .expect(422);
    expect(h.codeOf(badWindow)).toBe('VALIDATION_ERROR');
  });

  it('excludes born-waiting NO_DEPARTMENT_HEAD wait (C) and mid-step head loss wait (C2)', async () => {
    const today = h.today();

    // C: born waiting then head assigned via real route
    const uC = await makeUnit();
    const nextHeadC = await h.staff(uC.department, `K2-HC-${counter}`);
    await h.vacateHead(uC.department.id).expect(200);
    const born = await h.sent(uC.member, plan, { termMonths: 1 });
    await pause(1100);
    await h.makeHead(uC.department, nextHeadC);
    await h.decide(born.id, { decision: 'APPROVE' }, nextHeadC.account).expect(200);
    await finishSpendAndGrant(born.id, nextHeadC.account);

    const rawC = await timingsOf(born.id);
    const sumC = await getSummary(`from=${today}&to=${today}&departmentId=${uC.department.id}`);
    expect(sumC.counted).toBe(1);
    expect(sumC.excludedHeadWaitSeconds).toBeGreaterThanOrEqual(1);
    expect(sumC.medianApprovalSeconds).toBe(Math.max(0, (rawC.approvalSeconds ?? 0) - sumC.excludedHeadWaitSeconds));
    expect(sumC.unclosedWaits).toBe(0);

    // C2: head leaves while step is PENDING -> WAITING -> new head assigned
    const uC2 = await makeUnit();
    const nextHeadC2 = await h.staff(uC2.department, `K2-HC2-${counter}`);
    const mid = await h.sent(uC2.member, plan, { termMonths: 1 });
    await h.vacateHead(uC2.department.id).expect(200);
    await pause(1100);
    await h.makeHead(uC2.department, nextHeadC2);
    await h.decide(mid.id, { decision: 'APPROVE' }, nextHeadC2.account).expect(200);
    await finishSpendAndGrant(mid.id, nextHeadC2.account);

    const rawC2 = await timingsOf(mid.id);
    const sumC2 = await getSummary(`from=${today}&to=${today}&departmentId=${uC2.department.id}`);
    expect(sumC2.counted).toBe(1);
    expect(sumC2.excludedHeadWaitSeconds).toBeGreaterThanOrEqual(1);
    expect(sumC2.medianApprovalSeconds).toBe(Math.max(0, (rawC2.approvalSeconds ?? 0) - sumC2.excludedHeadWaitSeconds));
  });

  it('counts requesterBecameHeadSteps without subtracting wait for C4 (WAITING -> head) and C5 (born waiting -> head)', async () => {
    const today = h.today();

    // C4: vacated -> STEP_WAITING -> requester becomes head
    const uC4 = await makeUnit();
    const reqC4 = await h.sent(uC4.member, plan, { termMonths: 1 });
    await h.vacateHead(uC4.department.id).expect(200);
    await pause(200);
    await h.makeHead(uC4.department, uC4.member);
    await h.decideSpend(reqC4.id, { decision: 'APPROVE' }, h.boss.account).expect(200);
    await completeGrantFromApproved(reqC4.id);

    const sumC4 = await getSummary(`from=${today}&to=${today}&departmentId=${uC4.department.id}`);
    expect(sumC4.counted).toBe(1);
    expect(sumC4.requesterBecameHeadSteps).toBe(1);
    expect(sumC4.excludedHeadWaitSeconds).toBe(0);
    expect(sumC4.unclosedWaits).toBe(0);

    // C5: born waiting -> requester becomes head
    const uC5 = await makeUnit();
    await h.vacateHead(uC5.department.id).expect(200);
    const reqC5 = await h.sent(uC5.member, plan, { termMonths: 1 });
    await pause(200);
    await h.makeHead(uC5.department, uC5.member);
    await h.decideSpend(reqC5.id, { decision: 'APPROVE' }, h.boss.account).expect(200);
    await completeGrantFromApproved(reqC5.id);

    const sumC5 = await getSummary(`from=${today}&to=${today}&departmentId=${uC5.department.id}`);
    expect(sumC5.counted).toBe(1);
    expect(sumC5.requesterBecameHeadSteps).toBe(1);
    expect(sumC5.excludedHeadWaitSeconds).toBe(0);
    expect(sumC5.unclosedWaits).toBe(0);
  });

  it('reports completed RENEWAL separately by approvedAt window (D, D2, D3)', async () => {
    const u = await makeUnit();
    const today = h.today();
    const assignmentId = await seatOf(u.member, renewalSub, h.tomorrow());

    const created = await request(h.server())
      .post('/api/v1/access-requests/renewals')
      .set(h.as(u.member.account))
      .send({ assignmentId, extensionMonths: 3, businessReason: 'KPI-2 renewal check' })
      .expect(201);
    const renewalId = h.dataOf<{ request: { id: string } }>(created).request.id;

    await h.decide(renewalId, { decision: 'APPROVE' }, u.head.account).expect(200);
    await h.setPayments(renewalId, { amount: 5 * M });
    await h.sendOn([renewalId], u.head.account).expect(201);
    await h.decideSpend(renewalId, { decision: 'APPROVE' }, h.boss.account).expect(200);

    const extTask = (
      await h.ctx.sql.query<{ id: string }>(
        `SELECT id FROM provisioning_tasks WHERE request_id = $1 AND kind = 'EXTEND'`,
        [renewalId],
      )
    ).rows[0].id;
    await h.claim(extTask).expect(200);
    await h.complete(extTask, { evidence: 'Extended on vendor portal' }).expect(200);

    const inWin = await getSummary(`from=${today}&to=${today}&departmentId=${u.department.id}`);
    expect(inWin.counted).toBe(0);
    expect(inWin.renewals.count).toBe(1);
    expect(inWin.renewals.medianApprovalSeconds).not.toBeNull();

    // D3: window excluding approvedAt
    const outWin = await getSummary(`from=2020-01-01&to=2020-01-02&departmentId=${u.department.id}`);
    expect(outWin.counted).toBe(0);
    expect(outWin.renewals).toEqual({ count: 0, medianApprovalSeconds: null });
  });
});
