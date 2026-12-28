import request from 'supertest';
import { k1Checklist } from '../../support/k1-checklist';
import { OffboardingHarness } from '../../support/offboarding-harness';
import { dayOfTestYear, pretendBusinessToday } from '../../support/pretend-today';
import type { Unit } from '../../support/spend-harness';

const h = new OffboardingHarness();
const M = 1_000_000;

interface MoneyWire {
  currency: string;
  amountMinor: string;
}

interface TransferPreviewWire {
  commitmentToRelease: MoneyWire[];
  moneyBack: {
    cancelledRequests: MoneyWire[];
    unusedRightMonths: MoneyWire[];
    total: MoneyWire[];
  };
}

interface TransferDetailWire {
  id: string;
  commitmentsReleased: MoneyWire[];
  moneyBack: {
    cancelledRequests: MoneyWire[] | null;
    unusedRightMonths: MoneyWire[];
    total: MoneyWire[] | null;
  } | null;
}

describe('transfer moneyBack preview and history (SPEC 1.7 §4.1, VD-1..VD-7f, MUT-3, MUT-4)', () => {
  let counter = 0;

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

  const makeUnit = async (prefix: string): Promise<Unit> => {
    counter += 1;
    const u = await h.departmentWithHead(`${prefix}-${counter}`);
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
    return u;
  };

  const makePlanAt = async (kind: 'K1' | 'K2' | 'K4' | 'K5', monthlyMinor: number) => {
    if (kind === 'K5') return { subscriptionId: null as string | null, planId: await h.plan('K5') };
    if (kind === 'K4') return { subscriptionId: null as string | null, planId: await h.plan('K4') };
    const subscriptionId = await h.subscription(40, kind);
    await h.ctx.sql.query(
      `UPDATE subscriptions SET start_date = $3::date, end_date = $4::date, unit_price_minor = $2, monthly_unit_price_minor = $2, price_reporting_minor = $2 WHERE id = $1`,
      [subscriptionId, monthlyMinor, dayOfTestYear('01-01', h.year), dayOfTestYear('12-31', h.next)],
    );
    await h.ctx.sql.query(`UPDATE subscription_lines SET monthly_unit_price_minor = $2 WHERE subscription_id = $1`, [
      subscriptionId,
      monthlyMinor,
    ]);
    return { subscriptionId, planId: await h.planOf(subscriptionId) };
  };

  const approveRequest = async (u: Unit, planId: string, termMonths: number) => {
    const sent = await h.sent(u.member, planId, { termMonths });
    await h.decide(sent.id, { decision: 'APPROVE' }, u.head.account).expect(200);
    await h.sendOn([sent.id], u.head.account).expect(201);
    await h.decideSpend(sent.id, { decision: 'APPROVE' }, h.boss.account).expect(200);
    return sent.id;
  };

  const grantSeat = async (requestId: string, subscriptionId: string, seatMonthlyMinor: number) => {
    const task = h.dataOf<{ task: { id: string } }>(await h.grant({ requestId, subscriptionId }).expect(201)).task;
    await h.claim(task.id).expect(200);
    await h.complete(task.id, { evidence: 'Provisioned in console' }).expect(200);
    await h.ctx.sql.query(`UPDATE budget_commitments SET seat_monthly_minor = $2 WHERE request_id = $1`, [
      requestId,
      String(seatMonthlyMinor),
    ]);
    const row = (
      await h.ctx.sql.query<{ assignment_id: string }>('SELECT assignment_id FROM provisioning_tasks WHERE id = $1', [
        task.id,
      ])
    ).rows[0];
    return row.assignment_id;
  };

  const previewTransfer = async (employeeId: string, toDepartmentId: string, effectiveOn: string) =>
    h.dataOf<TransferPreviewWire>(
      await request(h.server())
        .post('/api/v1/department-transfers/preview')
        .set(h.as(h.sa))
        .send({ employeeId, toDepartmentId, effectiveOn, groundsNote: h.groundsNote })
        .expect(200),
    );

  const previewDeparture = async (employeeId: string, lastWorkingDay: string) =>
    h.dataOf<{ commitmentToRelease: MoneyWire[] }>(
      await request(h.server())
        .post('/api/v1/offboarding-cases/preview')
        .set(h.as(h.sa))
        .send({ employeeId, lastWorkingDay, accessBlockMode: 'WITH_LAST_DAY', groundsNote: h.groundsNote })
        .expect(200),
    );

  const readTransfer = async (id: string, account = h.sa) =>
    h.dataOf<TransferDetailWire>(await h.readTransfer(id, account).expect(200));

  it('VD-1, VD-2, VD-3 (MUT-3): preview matches effective history to the dong, is idempotent/read-only, and writes 2 REQUEST_CANCELLED + 3 TRANSFER_EFFECTIVE releases', async () => {
    setDay(dayOfTestYear('12-01', h.year));
    const u = await makeUnit('TMB-VD1');
    const dest = await makeUnit('TMB-VD1-DEST');

    const seatSpecs = [625_000, 420_000, 212_000];
    const seatRequestIds: string[] = [];
    for (const price of seatSpecs) {
      const p = await makePlanAt('K2', price);
      const reqId = await approveRequest(u, p.planId, 1);
      await grantSeat(reqId, p.subscriptionId!, price);
      seatRequestIds.push(reqId);
    }

    const open1 = await makePlanAt('K2', 500_000);
    const open2 = await makePlanAt('K2', 500_000);
    const openReq1 = await approveRequest(u, open1.planId, 1);
    const openReq2 = await approveRequest(u, open2.planId, 1);

    // VD-3: preview twice on 2026-12-06 for effectiveOn 2026-12-07 writes nothing.
    setDay(dayOfTestYear('12-06', h.year));
    const countsOf = async () => {
      const [rel, aud, not, states] = await Promise.all([
        h.ctx.sql.query<{ n: string }>('SELECT count(*)::text AS n FROM budget_commitment_releases'),
        h.ctx.sql.query<{ n: string }>('SELECT count(*)::text AS n FROM audit_events'),
        h.ctx.sql.query<{ n: string }>('SELECT count(*)::text AS n FROM in_app_notifications'),
        h.ctx.sql.query<{ state: string }>(
          'SELECT state::text FROM access_requests WHERE id = ANY($1::uuid[]) ORDER BY id',
          [[openReq1, openReq2]],
        ),
      ]);
      return { rel: rel.rows[0].n, aud: aud.rows[0].n, not: not.rows[0].n, states: states.rows };
    };
    const beforePreview = await countsOf();
    const first = await previewTransfer(u.member.employeeId, dest.department.id, dayOfTestYear('12-07', h.year));
    const second = await previewTransfer(u.member.employeeId, dest.department.id, dayOfTestYear('12-07', h.year));

    expect(first).toEqual(second);
    expect(await countsOf()).toEqual(beforePreview);
    expect(first.moneyBack).toEqual({
      cancelledRequests: [{ currency: 'VND', amountMinor: '1000000' }],
      unusedRightMonths: [{ currency: 'VND', amountMinor: '1013710' }],
      total: [{ currency: 'VND', amountMinor: '2013710' }],
    });
    expect(first.commitmentToRelease).toEqual([{ currency: 'VND', amountMinor: '1000000' }]);

    // VD-2: make transfer effective on 2026-12-07 and check history + ledger rows.
    setDay(dayOfTestYear('12-07', h.year));
    const recorded = await h.recorded({
      employeeId: u.member.employeeId,
      toDepartmentId: dest.department.id,
      effectiveOn: dayOfTestYear('12-07', h.year),
      groundsNote: h.groundsNote,
    });
    const detail = await readTransfer(recorded.id);

    expect(detail.moneyBack).toEqual(first.moneyBack);
    expect(detail.commitmentsReleased).toEqual([{ currency: 'VND', amountMinor: '1013710' }]);

    const ledger = await h.ctx.sql.query<{ reason: string; n: string }>(
      `SELECT r.reason::text AS reason, count(*)::text AS n
         FROM budget_commitment_releases r
         JOIN budget_commitments c ON c.id = r.commitment_id
        WHERE c.request_id = ANY($1::uuid[])
        GROUP BY r.reason ORDER BY r.reason`,
      [[...seatRequestIds, openReq1, openReq2]],
    );
    expect(ledger.rows).toEqual([
      { reason: 'REQUEST_CANCELLED', n: '2' },
      { reason: 'TRANSFER_EFFECTIVE', n: '3' },
    ]);

    // VD-7 (IT Admin): minimal projection returns moneyBack: null.
    const asIt = await readTransfer(recorded.id, h.it1);
    expect(asIt.moneyBack).toBeNull();
  }, 240_000);

  it('VD-1b & VD-7d (MUT-4): includes approved group line (300k) in transfer preview, departure preview, and effective history', async () => {
    setDay(dayOfTestYear('12-01', h.year));
    const u = await makeUnit('TMB-VD1B');
    const dest = await makeUnit('TMB-VD1B-DEST');
    const colleague = await h.staff(u.department, 'TMB-VD1B-COL');
    await h.ctx.sql.query(`UPDATE employees SET hire_date = '2025-01-01' WHERE id = $1`, [colleague.employeeId]);
    await h.ctx.sql.query(`UPDATE employee_placements SET valid_from = '2025-01-01' WHERE employee_id = $1`, [
      colleague.employeeId,
    ]);

    const open1 = await makePlanAt('K2', 500_000);
    const open2 = await makePlanAt('K2', 500_000);
    await approveRequest(u, open1.planId, 1);
    await approveRequest(u, open2.planId, 1);

    const groupPlan = await makePlanAt('K2', 300_000);
    const groupSent = h.dataOf<{ request: { id: string } }>(
      await request(h.server())
        .post('/api/v1/group-requests')
        .set(h.as(u.head.account))
        .send({
          planId: groupPlan.planId,
          lines: [{ employeeId: u.member.employeeId }, { employeeId: colleague.employeeId }],
          businessReason: 'Shared team license',
          termMonths: 1,
        })
        .expect(201),
    ).request;
    await h.sendOn([groupSent.id], u.head.account).expect(201);
    await h
      .decisionPost(`/api/v1/access-requests/${groupSent.id}/line-spend-decisions`, h.boss.account, '1.7', {
        lines: [
          { employeeId: u.member.employeeId, decision: 'APPROVE' },
          { employeeId: colleague.employeeId, decision: 'APPROVE' },
        ],
      })
      .expect(200);

    setDay(dayOfTestYear('12-06', h.year));
    const tPrev = await previewTransfer(u.member.employeeId, dest.department.id, dayOfTestYear('12-07', h.year));
    expect(tPrev.moneyBack.cancelledRequests).toEqual([{ currency: 'VND', amountMinor: '1300000' }]);

    // VD-7d: departure preview shares cancelRefundOf and includes the 300k group line.
    const dPrev = await previewDeparture(u.member.employeeId, dayOfTestYear('12-07', h.year));
    expect(dPrev.commitmentToRelease).toEqual([{ currency: 'VND', amountMinor: '1300000' }]);

    setDay(dayOfTestYear('12-07', h.year));
    const recorded = await h.recorded({
      employeeId: u.member.employeeId,
      toDepartmentId: dest.department.id,
      effectiveOn: dayOfTestYear('12-07', h.year),
      groundsNote: h.groundsNote,
    });
    const detail = await readTransfer(recorded.id);
    expect(detail.moneyBack?.cancelledRequests).toEqual([{ currency: 'VND', amountMinor: '1300000' }]);
  }, 240_000);

  it('VD-4, VD-5, VD-6, VD-7 (pending), VD-7f: empty K4/K5, K1-12m skip, legacy snapshot nulls, pending null, and legacy COMPLETED long-term seat', async () => {
    setDay(dayOfTestYear('12-06', h.year));
    const u4 = await makeUnit('TMB-VD4');
    const dest = await makeUnit('TMB-VD4-DEST');

    // VD-4: no paid requests, no monthly rights -> three empty arrays.
    const p4 = await previewTransfer(u4.member.employeeId, dest.department.id, dayOfTestYear('12-07', h.year));
    expect(p4.moneyBack).toEqual({ cancelledRequests: [], unusedRightMonths: [], total: [] });

    // VD-7 (pending): future effectiveOn -> moneyBack is null.
    const pending = await h.recorded({
      employeeId: u4.member.employeeId,
      toDepartmentId: dest.department.id,
      effectiveOn: dayOfTestYear('12-20', h.year),
      groundsNote: h.groundsNote,
    });
    expect((await readTransfer(pending.id)).moneyBack).toBeNull();

    // VD-5: legacy K1 12-month right -> unusedRightMonths empty in preview and history.
    setDay(dayOfTestYear('12-01', h.year));
    const u5 = await makeUnit('TMB-VD5');
    const k1Plan = await makePlanAt('K1', 500_000);
    const k1Req = await approveRequest(u5, k1Plan.planId, 12);
    await h.ctx.sql.query(`UPDATE plans SET reference_commitment_months = 12 WHERE id = $1`, [k1Plan.planId]);
    const k1Task = h.dataOf<{ task: { id: string } }>(
      await h.grant({ requestId: k1Req, subscriptionId: k1Plan.subscriptionId! }).expect(201),
    ).task;
    await h.claim(k1Task.id).expect(200);
    await h.complete(k1Task.id, { k1Checklist: k1Checklist('GRANT', 'K1 annual granted') }).expect(200);

    setDay(dayOfTestYear('12-06', h.year));
    const p5 = await previewTransfer(u5.member.employeeId, dest.department.id, dayOfTestYear('12-07', h.year));
    expect(p5.moneyBack.unusedRightMonths).toEqual([]);

    setDay(dayOfTestYear('12-07', h.year));
    const rec5 = await h.recorded({
      employeeId: u5.member.employeeId,
      toDepartmentId: dest.department.id,
      effectiveOn: dayOfTestYear('12-07', h.year),
      groundsNote: h.groundsNote,
    });
    expect((await readTransfer(rec5.id)).moneyBack?.unusedRightMonths).toEqual([]);

    // VD-6: legacy snapshot without requestsReleased -> cancelledRequests: null, total: null, unusedRightMonths preserved.
    await h.ctx.sql.query('BEGIN');
    try {
      await h.ctx.sql.query('ALTER TABLE department_transfers DISABLE TRIGGER USER');
      await h.ctx.sql.query(
        `UPDATE department_transfers
            SET snapshot_before = jsonb_set(snapshot_before - 'requestsReleased', '{commitmentsReleased}', '[{"currency":"VND","amountMinor":"1013710"}]'::jsonb)
          WHERE id = $1`,
        [rec5.id],
      );
      await h.ctx.sql.query('ALTER TABLE department_transfers ENABLE TRIGGER USER');
      await h.ctx.sql.query('COMMIT');
    } catch (error) {
      await h.ctx.sql.query('ROLLBACK');
      throw error;
    }
    const vd6 = await readTransfer(rec5.id);
    expect(vd6.moneyBack).toEqual({
      cancelledRequests: null,
      unusedRightMonths: [{ currency: 'VND', amountMinor: '1013710' }],
      total: null,
    });

    // VD-7f: legacy COMPLETED long-term request (term_months NULL) whose seat got migrated expected_end_date = 2026-12-31.
    setDay(dayOfTestYear('12-01', h.year));
    const u7f = await makeUnit('TMB-VD7F');
    const p7f = await makePlanAt('K2', 600_000);
    const req7f = await approveRequest(u7f, p7f.planId, 1);
    const asgn7f = await grantSeat(req7f, p7f.subscriptionId!, 600_000);
    await h.ctx.sql.query(
      `UPDATE access_requests SET term_until_year_end = false, term_months = NULL, expected_end_date = NULL WHERE id = $1`,
      [req7f],
    );
    await h.ctx.sql.query(`ALTER TABLE license_assignments DISABLE TRIGGER license_assignments_immutable`);
    try {
      await h.ctx.sql.query(`UPDATE license_assignments SET expected_end_date = $2::date WHERE id = $1`, [
        asgn7f,
        dayOfTestYear('12-31', h.year),
      ]);
    } finally {
      await h.ctx.sql.query(`ALTER TABLE license_assignments ENABLE TRIGGER license_assignments_immutable`);
    }

    setDay(dayOfTestYear('12-06', h.year));
    const prev7f = await previewTransfer(u7f.member.employeeId, dest.department.id, dayOfTestYear('12-07', h.year));
    // 6/31 used = round(600000*6/31) = 116129 -> unused = 600000 - 116129 = 483871 (same as pre-D1 open-ended right).
    expect(prev7f.moneyBack.unusedRightMonths).toEqual([{ currency: 'VND', amountMinor: '483871' }]);
  }, 240_000);
});
