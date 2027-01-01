import request from 'supertest';
import { assignmentIdOf, importSeats } from '../../support/builders/seat.builder';
import { GroupHarness } from '../../support/group-harness';
import type { Person } from '../../support/request-harness';
import type { Unit } from '../../support/spend-harness';

const h = new GroupHarness();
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

const plusSeconds = (base: Date, sec: number) => new Date(base.getTime() + sec * 1000);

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

  const completeFromNeedHead = async (requestId: string, headAccount: Person['account']): Promise<void> => {
    await h.decide(requestId, { decision: 'APPROVE' }, headAccount).expect(200);
    await h.setPayments(requestId, { amount: 5 * M });
    await h.sendOn([requestId], headAccount).expect(201);
    await h.decideSpend(requestId, { decision: 'APPROVE' }, h.boss.account).expect(200);
    await completeGrantFromApproved(requestId);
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

  const rewindSubmittedAndNeed = async (requestId: string) => {
    await h.ctx.sql.query(
      `UPDATE access_requests SET submitted_at = submitted_at - interval '10 seconds' WHERE id = $1`,
      [requestId],
    );
    await h.ctx.sql.query(
      `UPDATE access_request_steps SET created_at = created_at - interval '10 seconds' WHERE request_id = $1 AND kind = 'NEED'`,
      [requestId],
    );
  };

  const setAuditOccurredAt = async (action: string, stepId: string, occurredAt: Date): Promise<void> => {
    await h.ctx.sql.query('BEGIN');
    try {
      await h.ctx.sql.query('ALTER TABLE audit_events DISABLE TRIGGER USER');
      const { rowCount } = await h.ctx.sql.query(
        `UPDATE audit_events SET occurred_at = $3 WHERE resource_id = $1 AND action = $2`,
        [stepId, action, occurredAt],
      );
      expect(rowCount).toBe(1);
      await h.ctx.sql.query('ALTER TABLE audit_events ENABLE TRIGGER USER');
      await h.ctx.sql.query('COMMIT');
    } catch (error) {
      await h.ctx.sql.query('ROLLBACK');
      throw error;
    }
  };

  const setExactGrantTimings = async (
    requestId: string,
    { grantCompletedAt, totalSeconds = 10_800 }: { grantCompletedAt?: Date; totalSeconds?: number } = {},
  ): Promise<{ t0: Date; tGrant: Date; needStepId: string }> => {
    if (grantCompletedAt) {
      await h.ctx.sql.query(`UPDATE access_requests SET grant_completed_at = $2 WHERE id = $1`, [
        requestId,
        grantCompletedAt,
      ]);
    }
    const reqRow = (
      await h.ctx.sql.query<{ grant_completed_at: Date }>(
        `SELECT grant_completed_at FROM access_requests WHERE id = $1`,
        [requestId],
      )
    ).rows[0];
    const tGrant = new Date(reqRow.grant_completed_at);
    const t0 = plusSeconds(tGrant, -totalSeconds);
    // The policy rounds approval and grant durations separately. Each fixture duration uses whole seconds.
    const needDecided = plusSeconds(t0, Math.floor(totalSeconds / 2));
    const spendDecided = plusSeconds(t0, Math.floor((2 * totalSeconds) / 3));

    await h.ctx.sql.query(`UPDATE access_requests SET submitted_at = $2 WHERE id = $1`, [requestId, t0]);
    await h.ctx.sql.query(
      `UPDATE access_request_steps
          SET created_at = CASE WHEN kind = 'SPEND_APPROVAL' THEN $3::timestamptz ELSE $2::timestamptz END,
              assigned_at = CASE WHEN kind = 'SPEND_APPROVAL' THEN $3::timestamptz ELSE $2::timestamptz END,
              decided_at = CASE WHEN decided_at IS NULL THEN NULL
                                WHEN kind = 'SPEND_APPROVAL' THEN $4::timestamptz
                                ELSE $3::timestamptz END
        WHERE request_id = $1`,
      [requestId, t0, needDecided, spendDecided],
    );

    const needStepId = (
      await h.ctx.sql.query<{ id: string }>(
        `SELECT id FROM access_request_steps WHERE request_id = $1 AND kind = 'NEED' ORDER BY sequence LIMIT 1`,
        [requestId],
      )
    ).rows[0].id;
    return { t0, tGrant, needStepId };
  };

  const asServiceAccount = async (requestId: string, responsibleEmployeeId: string): Promise<void> => {
    await h.ctx.sql.query('BEGIN');
    try {
      await h.ctx.sql.query(`UPDATE access_requests SET type = 'SERVICE_ACCOUNT' WHERE id = $1`, [requestId]);
      await h.ctx.sql.query(
        `INSERT INTO access_request_service_accounts (request_id, purpose, expected_identifier, responsible_employee_id)
         VALUES ($1, 'KPI-2 integration exclusion fixture', 'svc-kpi2', $2)`,
        [requestId, responsibleEmployeeId],
      );
      await h.ctx.sql.query('COMMIT');
    } catch (error) {
      await h.ctx.sql.query('ROLLBACK');
      throw error;
    }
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

  it('computes A median (100/200/400 -> 200), excludes E incomplete, enforces F 367-day 422 & G 403', async () => {
    const u = await makeUnit();
    const today = h.today();
    const m2 = await h.staff(u.department, `K2-A2-${counter}`);
    const m3 = await h.staff(u.department, `K2-A3-${counter}`);
    const m4 = await h.staff(u.department, `K2-A4-${counter}`);

    const r1 = await completePaidRequest(u);
    const r2 = await completePaidRequest({ ...u, member: m2 });
    const r3 = await completePaidRequest({ ...u, member: m3 });
    await setExactGrantTimings(r1, { totalSeconds: 100 });
    await setExactGrantTimings(r2, { totalSeconds: 400 });
    await setExactGrantTimings(r3, { totalSeconds: 200 });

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

  it('excludes born-waiting NO_DEPARTMENT_HEAD wait (C) and mid-step head loss wait (C2) for exact 3600s', async () => {
    const today = h.today();

    // C: real born-waiting flow (vacateHead -> sent -> makeHead writes STEP_ASSIGNED_FROM_WAIT), then deterministic timestamps
    const uC = await makeUnit();
    const nextHeadC = await h.staff(uC.department, `K2-C-H-${counter}`);
    await h.vacateHead(uC.department.id).expect(200);
    const reqC = await h.sent(uC.member, plan, { termMonths: 1 });
    await h.makeHead(uC.department, nextHeadC);
    await completeFromNeedHead(reqC.id, nextHeadC.account);
    const { t0: t0C, needStepId: needC } = await setExactGrantTimings(reqC.id);
    await setAuditOccurredAt('ACCESS_REQUEST.STEP_ASSIGNED_FROM_WAIT', needC, plusSeconds(t0C, 3600));

    const rawC = await timingsOf(reqC.id);
    expect(rawC.approvalSeconds).toBe(7200);
    expect(rawC.totalSeconds).toBe(10_800);
    const sumC = await getSummary(`from=${today}&to=${today}&departmentId=${uC.department.id}`);
    expect(sumC.counted).toBe(1);
    expect(sumC.excludedHeadWaitSeconds).toBe(3600);
    expect(sumC.medianApprovalSeconds).toBe(3600);
    expect(sumC.medianTotalSeconds).toBe(7200);
    expect(sumC.unclosedWaits).toBe(0);

    // C2: real mid-step head loss (sent -> vacateHead writes STEP_WAITING -> makeHead writes STEP_ASSIGNED_FROM_WAIT)
    const uC2 = await makeUnit();
    const nextHeadC2 = await h.staff(uC2.department, `K2-C2-H-${counter}`);
    const reqC2 = await h.sent(uC2.member, plan, { termMonths: 1 });
    await h.vacateHead(uC2.department.id).expect(200);
    await h.makeHead(uC2.department, nextHeadC2);
    await completeFromNeedHead(reqC2.id, nextHeadC2.account);
    const { t0: t0C2, needStepId: needC2 } = await setExactGrantTimings(reqC2.id);
    await setAuditOccurredAt('ACCESS_REQUEST.STEP_WAITING', needC2, plusSeconds(t0C2, 600));
    await setAuditOccurredAt('ACCESS_REQUEST.STEP_ASSIGNED_FROM_WAIT', needC2, plusSeconds(t0C2, 4200));

    const sumC2 = await getSummary(`from=${today}&to=${today}&departmentId=${uC2.department.id}`);
    expect(sumC2.counted).toBe(1);
    expect(sumC2.excludedHeadWaitSeconds).toBe(3600);
    expect(sumC2.medianApprovalSeconds).toBe(3600);
    expect(sumC2.medianTotalSeconds).toBe(7200);
    expect(sumC2.unclosedWaits).toBe(0);
  });

  it('counts requesterBecameHeadSteps without subtracting wait for C4 (WAITING -> head) and C5 (born waiting -> head)', async () => {
    const today = h.today();

    // C4: vacated -> STEP_WAITING -> requester becomes head
    const uC4 = await makeUnit();
    const reqC4 = await h.sent(uC4.member, plan, { termMonths: 1 });
    await h.vacateHead(uC4.department.id).expect(200);
    await rewindSubmittedAndNeed(reqC4.id);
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
    await rewindSubmittedAndNeed(reqC5.id);
    await h.makeHead(uC5.department, uC5.member);
    await h.decideSpend(reqC5.id, { decision: 'APPROVE' }, h.boss.account).expect(200);
    await completeGrantFromApproved(reqC5.id);

    const sumC5 = await getSummary(`from=${today}&to=${today}&departmentId=${uC5.department.id}`);
    expect(sumC5.counted).toBe(1);
    expect(sumC5.requesterBecameHeadSteps).toBe(1);
    expect(sumC5.excludedHeadWaitSeconds).toBe(0);
    expect(sumC5.unclosedWaits).toBe(0);
  });

  it('unions overlapping waits on a 2-NEED GROUP_GRANT (3600s, not 7200s) and excludes SERVICE_ACCOUNT', async () => {
    counter += 1;
    const uG = await h.departmentWithHead(`P-K2-${counter}`);
    await h.setItAdminInCharge(uG.department, { employeeId: h.it1.employeeId, account: h.it1 });
    await h.roomFor(uG);
    const today = h.today();
    const [col1, col2, mSvc] = await h.colleagues(uG, 3);
    const headG2 = await h.staff(uG.department, `K2-G-H2-${counter}`);
    const headG3 = await h.staff(uG.department, `K2-G-H3-${counter}`);

    // Step 1 (NEED): real head loss wait -> reassigned -> RETURN to requester
    const groupId = h.dataOf<{ request: { id: string } }>(
      await h.submitGroup(h.groupBody(plan, [col1, col2]), col1.account).expect(201),
    ).request.id;
    await h.vacateHead(uG.department.id).expect(200);
    await h.makeHead(uG.department, headG2);
    const no = h.checklists.questionsOf('1.2')[0];
    await h
      .decideLines(
        groupId,
        {
          lines: [col1, col2].map((person) => ({
            employeeId: person.employeeId,
            decision: 'RETURN',
            reason: 'Clarify group scope',
          })),
          checklist: h.checklists.answer('1.2', [no]),
        },
        headG2.account,
      )
      .expect(200);

    // Step 2 (NEED): resubmit -> real head loss wait -> reassigned -> APPROVE -> spend -> grant
    await request(h.server())
      .post(`/api/v1/access-requests/${groupId}/resubmission`)
      .set(h.as(col1.account))
      .send({ replyNote: 'Both lines confirmed' })
      .expect(200);
    await h.vacateHead(uG.department.id).expect(200);
    await h.makeHead(uG.department, headG3);
    await h
      .decideLines(
        groupId,
        { lines: [col1, col2].map((person) => ({ employeeId: person.employeeId, decision: 'APPROVE' })) },
        headG3.account,
      )
      .expect(200);
    await h.sendOn([groupId], headG3.account).expect(201);
    await h
      .decideSpendLines(
        groupId,
        { lines: [col1, col2].map((person) => ({ employeeId: person.employeeId, decision: 'APPROVE' })) },
        h.boss.account,
      )
      .expect(200);
    for (const person of [col1, col2]) {
      const taskId = h.dataOf<{ task: { id: string } }>(
        await h
          .grantLine({ requestId: groupId, beneficiaryEmployeeId: person.employeeId, subscriptionId }, h.it1)
          .expect(201),
      ).task.id;
      await h.claim(taskId).expect(200);
      await h.complete(taskId, { evidence: 'Granted line for KPI-2 union check' }).expect(200);
    }

    const needStepIds = (
      await h.ctx.sql.query<{ id: string }>(
        `SELECT id FROM access_request_steps WHERE request_id = $1 AND kind = 'NEED' ORDER BY sequence`,
        [groupId],
      )
    ).rows.map((row) => row.id);
    expect(needStepIds).toHaveLength(2);
    const [step1Id, step2Id] = needStepIds;

    const { t0 } = await setExactGrantTimings(groupId);
    await setAuditOccurredAt('ACCESS_REQUEST.STEP_WAITING', step1Id, plusSeconds(t0, 600));
    await setAuditOccurredAt('ACCESS_REQUEST.STEP_ASSIGNED_FROM_WAIT', step1Id, plusSeconds(t0, 4200));
    await setAuditOccurredAt('ACCESS_REQUEST.STEP_WAITING', step2Id, plusSeconds(t0, 600));
    await setAuditOccurredAt('ACCESS_REQUEST.STEP_ASSIGNED_FROM_WAIT', step2Id, plusSeconds(t0, 4200));

    // Completed SERVICE_ACCOUNT request in the same department/window must be excluded
    const svcId = await completePaidRequest({ ...uG, head: headG3, member: mSvc });
    await asServiceAccount(svcId, mSvc.employeeId);

    const summary = await getSummary(`from=${today}&to=${today}&departmentId=${uG.department.id}`);
    expect(summary.counted).toBe(1);
    expect(summary.excludedHeadWaitSeconds).toBe(3600);
    expect(summary.medianApprovalSeconds).toBe(3600);
    expect(summary.medianTotalSeconds).toBe(7200);
  });

  it('applies Asia/Ho_Chi_Minh day boundaries: includes 23:30+07:00 on to and excludes 00:10+07:00 on to+1', async () => {
    const uB = await makeUnit();
    const other = await h.staff(uB.department, `K2-BND-${counter}`);
    const rIn = await completePaidRequest(uB);
    const rOut = await completePaidRequest({ ...uB, member: other });

    await setExactGrantTimings(rIn, { grantCompletedAt: new Date('2026-08-10T23:30:00+07:00'), totalSeconds: 100 });
    await setExactGrantTimings(rOut, { grantCompletedAt: new Date('2026-08-11T00:10:00+07:00'), totalSeconds: 200 });

    const onTo = await getSummary(`from=2026-08-10&to=2026-08-10&departmentId=${uB.department.id}`);
    expect(onTo.counted).toBe(1);
    expect(onTo.medianTotalSeconds).toBe(100);

    const onNext = await getSummary(`from=2026-08-11&to=2026-08-11&departmentId=${uB.department.id}`);
    expect(onNext.counted).toBe(1);
    expect(onNext.medianTotalSeconds).toBe(200);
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
    await h.completeExtension(extTask, { evidence: 'Extended on vendor portal' }).expect(200);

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
