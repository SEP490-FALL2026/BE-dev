import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { PrismaService } from '../../../src/infrastructure/database/prisma.service';
import { bodyOf } from '../../support/api-body';
import { ReturnHarness } from '../../support/return-harness';

describe('renewal policy cross-check', () => {
  const h = new ReturnHarness();
  let paid: { subscriptionId: string; planId: string };
  let otherPlan: { id: string; name: string };

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
    const subscriptionId = await h.subscription(20, 'K2');
    const planId = await h.planOf(subscriptionId);
    paid = { subscriptionId, planId };
    const db = h.ctx.app.get(PrismaService);
    const base = await db.plan.findUniqueOrThrow({ where: { id: planId } });
    otherPlan = await db.plan.create({
      data: { ...base, id: randomUUID(), name: 'W8 additional plan', normalizedName: 'w8 additional plan' },
    });
    await h.groupTogether([planId, otherPlan.id]);
    await h
      .declareTaxProfile((await h.vendorOf(planId)).id, [{ taxType: 'GTGT', ratePercent: '10', deductible: true }])
      .expect(200);
  }, 240_000);

  afterAll(() => h.stop());

  it.each([false, true])('checks a renewal at the first approval with other plan held = %s', async (holdOtherPlan) => {
    const unit = await h.departmentWithHead(holdOtherPlan ? 'W8-RENEW-OTHER' : 'W8-RENEW-SAME');
    await h.budgetFor(unit, { total: 100_000_000 });
    await h.setItAdminInCharge(unit.department, { employeeId: h.it1.employeeId, account: h.it1 });
    const assignmentId = await h.seatOf(unit.member, paid, { expectedEndDate: h.inDays(5) });
    if (holdOtherPlan) {
      await h.ctx.sql.query(
        `INSERT INTO license_assignments
           (id, organization_id, kind, source, plan_id, employee_id, account_identifier, normalized_account_identifier,
            valid_from, valid_from_basis, created_by_app_user_id)
         VALUES ($1, $2, 'PERSONAL', 'REQUEST', $3, $4, 'renew-extra@acme.vn', 'renew-extra@acme.vn',
                 '2020-01-10', 'ACTUAL', $5)`,
        [randomUUID(), h.seed.organizationId, otherPlan.id, unit.member.employeeId, h.it1.appUserId],
      );
    }
    const { request: renewal } = await h.renewed(unit.member.account, {
      assignmentId,
      extensionMonths: 11,
      businessReason: 'The work continues over the next year',
    });
    const verdict = request(h.server())
      .post(`/api/v1/access-requests/${renewal.id}/need-decision`)
      .set(h.as(unit.head.account))
      .send({ decision: 'APPROVE', checklist: h.checklists.yes('1.2') });
    if (!holdOtherPlan) {
      await verdict.expect(200);
      return;
    }
    const rejected = await verdict.expect(422);
    expect(bodyOf(rejected).error).toMatchObject({
      code: 'POLICY.CROSS_CHECK_UNCONFIRMED',
      details: {
        mismatches: [
          {
            requestId: renewal.id,
            heldPlans: [{ planId: otherPlan.id, planName: otherPlan.name }],
          },
        ],
      },
    });
  });
});
