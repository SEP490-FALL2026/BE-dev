import request from 'supertest';
import { declareApplication, declarePlan, declareSubscription } from '../../support/builders/catalog.builder';
import { insertProvisioningEvidenceFor } from '../../support/evidence-file';
import { InvoiceHarness } from '../../support/invoice-harness';
import { k1Checklist } from '../../support/k1-checklist';

const h = new InvoiceHarness();
const M = 1_000_000;
const MONTH = 500_000n;
const NO_COMM = { personToPersonMessaging: false, callsOrMeetings: false, mailbox: false };

interface ReleaseRow {
  amount_minor: string;
  reason: string;
}

/**
 * AC-14 (SPEC 2.2 §4, §11): completing a PLAN_SWITCH revocation on a K1 right granted from a committed Request
 * via the real revocation-completion route triggers SeatReleaseService.afterRevocation:
 * - (a) K1 monthly (3 months x 500,000 = 1,500,000, paidThroughOn = Jan 31 of h.year):
 *   months 2 and 3 are unreleased -> released_minor = 1,000,000, exactly 1 REVOKED ledger row.
 * - (b) K1 12-month personal commitment (personal_commitment_months = 12, paidThroughOn = Jan 31 of h.year):
 *   commitment.year (h.year) <= fiscalYearOf(paidThroughOn) (h.year) -> released_minor = 0, 0 REVOKED rows.
 */
describe('plan-switch K1 commitment release on revocation completion (AC-14, PostgreSQL)', () => {
  let planPlus: string;
  let planTeam: string;
  let subPlus: string;
  let subTeam: string;
  let counter = 0;

  beforeAll(async () => {
    await h.start();
    await h.withApprover();

    const appId = await declareApplication(h.ctx, h.it1.accessToken, {
      name: h.unique('SwitchK1RelApp'),
      kind: 'SAAS',
      vendorName: h.unique('SwitchK1RelVendor'),
      dataSensitivity: 'LOW',
      communication: NO_COMM,
    });
    planPlus = await declarePlan(h.ctx, h.it1.accessToken, {
      applicationId: appId,
      name: h.unique('PlusK1'),
      provisioningType: 'K1',
      pricingModel: 'PER_SEAT',
      controlLevel: 'FULL',
    });
    planTeam = await declarePlan(h.ctx, h.it1.accessToken, {
      applicationId: appId,
      name: h.unique('TeamK2'),
      provisioningType: 'K2',
      pricingModel: 'PER_SEAT',
      controlLevel: 'FULL',
    });
    subPlus = await declareSubscription(h.ctx, h.it1.accessToken, {
      planId: planPlus,
      kind: 'TERM',
      billingCycle: 'MONTHLY',
      unitPrice: { amount: '500000', currency: 'VND' },
      startDate: `${h.year}-01-01`,
      purchasedQuantity: 10,
    });
    subTeam = await declareSubscription(h.ctx, h.it1.accessToken, {
      planId: planTeam,
      kind: 'TERM',
      billingCycle: 'MONTHLY',
      unitPrice: { amount: '700000', currency: 'VND' },
      startDate: `${h.year}-01-01`,
      purchasedQuantity: 20,
    });
  }, 240000);

  afterAll(async () => {
    await h.stop();
  });

  const runK1SwitchAndRevoke = async (personalCommitmentMonths: 1 | 12) => {
    const unit = await h.departmentWithHead(`P-AC14-${(counter += 1)}`);
    await h.setItAdminInCharge(unit.department, { employeeId: h.it1.employeeId, account: h.it1 });
    await h.budgetFor(unit, { total: 100 * M });

    // 1. Committed K1 Plus request (3 months x 500,000 = 1,500,000 in h.year) — NOT baseline.
    const plusReqId = await h.waitingForApprover(unit, planPlus, { amount: 3 * Number(MONTH) });
    await h.ctx.sql.query(
      `UPDATE access_requests
          SET amount_months = 3, price_kind = 'RECURRING', term_months = 3, expected_end_date = NULL, budget_year = $2
        WHERE id = $1`,
      [plusReqId, h.year],
    );
    await h.decideSpend(plusReqId, { decision: 'APPROVE' }, h.boss.account).expect(200);
    await h.ctx.sql.query(`UPDATE budget_commitments SET seat_monthly_minor = $2 WHERE request_id = $1`, [
      plusReqId,
      MONTH.toString(),
    ]);

    // The exact term below is seeded after opening the task. Suppress the late-grant calculation for this setup grant.
    await h.ctx.sql.query('UPDATE access_requests SET expected_end_date = make_date($2, 12, 31) WHERE id = $1', [
      plusReqId,
      h.year,
    ]);
    // 2. Grant K1 Plus through real provisioning routes.
    const plusGrantRes = await request(h.server())
      .post('/api/v1/provisioning-tasks')
      .set(h.as(h.it1))
      .send({ requestId: plusReqId, subscriptionId: subPlus })
      .expect(201);
    const plusTaskId = h.dataOf<{ task: { id: string } }>(plusGrantRes).task.id;
    await request(h.server()).post(`/api/v1/provisioning-tasks/${plusTaskId}/claim`).set(h.as(h.it1)).expect(200);
    await h.complete(plusTaskId, { evidence: 'Granted K1 Plus', k1Checklist: k1Checklist('GRANT') }).expect(200);

    await h.ctx.sql.query('UPDATE access_requests SET expected_end_date = NULL WHERE id = $1', [plusReqId]);

    const { rows: plusSeatRows } = await h.ctx.sql.query<{ id: string }>(
      `SELECT assignment_id AS id FROM provisioning_tasks WHERE request_id = $1 AND kind = 'GRANT' LIMIT 1`,
      [plusReqId],
    );
    const plusAssignmentId = plusSeatRows[0].id;

    // Anchor fixed dates in h.year (Jan 1 .. Mar 31) so CI in December never crosses year boundaries.
    const startOn = `${h.year}-01-01`;
    const endOn = `${h.year}-03-31`;
    const paidThroughOn = `${h.year}-01-31`;
    await h.ctx.sql.query(`ALTER TABLE license_assignments DISABLE TRIGGER license_assignments_immutable`);
    try {
      await h.ctx.sql.query(
        `UPDATE license_assignments
            SET valid_from = $2::date,
                granted_on = $2::date,
                expected_end_date = $3::date,
                billing_anchor_on = $2::date,
                personal_commitment_months = $4
          WHERE id = $1`,
        [plusAssignmentId, startOn, endOn, personalCommitmentMonths],
      );
    } finally {
      await h.ctx.sql.query(`ALTER TABLE license_assignments ENABLE TRIGGER license_assignments_immutable`);
    }

    // 3. Submit and grant Team switch request -> opens PLAN_SWITCH revocation on Plus.
    const switchRes = await request(h.server())
      .post('/api/v1/access-requests')
      .set(h.as(unit.member.account))
      .send({
        planId: planTeam,
        businessReason: 'Switch from K1 Plus to Team',
        termMonths: 6,
        switchFromAssignmentId: plusAssignmentId,
      })
      .expect(201);
    const switchReqId = h.dataOf<{ request: { id: string } }>(switchRes).request.id;
    await h.ctx.sql.query(`UPDATE access_requests SET state = 'AWAITING_EXECUTION' WHERE id = $1`, [switchReqId]);

    const teamGrantRes = await request(h.server())
      .post('/api/v1/provisioning-tasks')
      .set(h.as(h.it1))
      .send({ requestId: switchReqId, subscriptionId: subTeam })
      .expect(201);
    const teamTaskId = h.dataOf<{ task: { id: string } }>(teamGrantRes).task.id;
    await request(h.server()).post(`/api/v1/provisioning-tasks/${teamTaskId}/claim`).set(h.as(h.it1)).expect(200);
    await h.complete(teamTaskId, { evidence: 'Granted Team for plan switch' }).expect(200);

    // 4. Complete the auto-opened PLAN_SWITCH revocation through the real route.
    const { rows: revRows } = await h.ctx.sql.query<{ id: string }>(
      `SELECT pt.id
         FROM provisioning_tasks pt
         JOIN provisioning_task_reasons pr ON pr.task_id = pt.id
        WHERE pt.assignment_id = $1 AND pt.kind = 'REVOKE' AND pr.source = 'PLAN_SWITCH'
        LIMIT 1`,
      [plusAssignmentId],
    );
    expect(revRows).toHaveLength(1);
    const revTaskId = revRows[0].id;

    await request(h.server()).post(`/api/v1/provisioning-tasks/${revTaskId}/claim`).set(h.as(h.it1)).expect(200);
    await request(h.server())
      .post(`/api/v1/provisioning-tasks/${revTaskId}/revocation-completion`)
      .set(h.as(h.it1))
      .send({
        completion: 'RENEWAL_CANCELLED',
        evidence: 'Cancelled K1 auto-renewal after plan switch',
        evidenceDocumentIds: [await insertProvisioningEvidenceFor(h, h.it1)],
        paidThroughOn,
        accessState: 'UNTIL_PAID_END',
        k1Checklist: k1Checklist('STILL_EMPLOYED'),
      })
      .expect(200);

    const { rows: commitmentRows } = await h.ctx.sql.query<{ id: string; released_minor: string }>(
      `SELECT id, released_minor::text FROM budget_commitments WHERE request_id = $1 AND year = $2`,
      [plusReqId, h.year],
    );
    const commitment = commitmentRows[0];
    const { rows: releases } = await h.ctx.sql.query<ReleaseRow>(
      `SELECT amount_minor::text, reason::text
         FROM budget_commitment_releases
        WHERE commitment_id = $1
        ORDER BY released_at, id`,
      [commitment.id],
    );
    return { commitment, releases };
  };

  it('AC-14 (a): K1 monthly releases 2 unpaid months (1,000,000) with one REVOKED ledger row', async () => {
    // Expected: 3 months (Jan..Mar h.year) x 500,000 = 1,500,000; paidThroughOn = Jan 31 (end of month 1).
    // Unpaid months = Feb + Mar (2 months) x 500,000 = 1,000,000.
    const { commitment, releases } = await runK1SwitchAndRevoke(1);

    expect(commitment.released_minor).toBe('1000000');
    expect(releases).toEqual([{ amount_minor: '1000000', reason: 'REVOKED' }]);
  });

  it('AC-14 (b): K1 12-month personal commitment releases 0 and writes no REVOKED row for paidThroughOn year', async () => {
    // Expected: personal_commitment_months = 12, paidThroughOn = Jan 31 of h.year ->
    // commitment.year (h.year) <= fiscalYearOf(paidThroughOn) (h.year) -> released_minor = 0, no REVOKED row.
    const { commitment, releases } = await runK1SwitchAndRevoke(12);

    expect(commitment.released_minor).toBe('0');
    expect(releases).toEqual([]);
  });
});
