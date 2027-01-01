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

  it.each(['none', 'need', 'spend'] as const)('checks a renewal when a second plan is held at %s', async (stage) => {
    const unit = await h.departmentWithHead(`W8-RENEW-${stage.toUpperCase()}`);
    await h.budgetFor(unit, { total: 100_000_000 });
    await h.setItAdminInCharge(unit.department, { employeeId: h.it1.employeeId, account: h.it1 });
    const assignmentId = await h.seatOf(unit.member, paid, { expectedEndDate: h.inDays(5) });
    const holdOtherPlan = () =>
      h.ctx.sql.query(
        `INSERT INTO license_assignments
           (id, organization_id, kind, source, plan_id, employee_id, account_identifier, normalized_account_identifier,
            valid_from, valid_from_basis, created_by_app_user_id)
         VALUES ($1, $2, 'PERSONAL', 'REQUEST', $3, $4, $5, $5, '2020-01-10', 'ACTUAL', $6)`,
        [
          randomUUID(),
          h.seed.organizationId,
          otherPlan.id,
          unit.member.employeeId,
          `renew-${stage}@acme.vn`,
          h.it1.appUserId,
        ],
      );
    if (stage === 'need') await holdOtherPlan();
    const { request: renewal } = await h.renewed(unit.member.account, {
      assignmentId,
      extensionMonths: 11,
      businessReason: 'The work continues over the next year',
    });
    const verdict = request(h.server())
      .post(`/api/v1/access-requests/${renewal.id}/need-decision`)
      .set(h.as(unit.head.account))
      .send({ decision: 'APPROVE', checklist: h.checklists.yes('1.2') });
    const mismatch = (questionCode: string) => ({
      code: 'POLICY.CROSS_CHECK_UNCONFIRMED',
      details: {
        mismatches: [
          { requestId: renewal.id, questionCode, heldPlans: [{ planId: otherPlan.id, planName: otherPlan.name }] },
        ],
      },
    });
    if (stage === 'need') {
      expect(bodyOf(await verdict.expect(422)).error).toMatchObject(mismatch('1.2-08'));
      return;
    }
    await verdict.expect(200);
    await h.setPayments(renewal.id, { amount: 5_000_000 });
    await h.sendOn([renewal.id], unit.head.account).expect(201);
    const approveSpend = (confirmations: object[] = []) =>
      h.decideSpend(
        renewal.id,
        { decision: 'APPROVE', checklist: h.checklists.yes('1.7'), confirmations },
        h.boss.account,
      );
    const extendTasks = async () =>
      (
        await h.ctx.sql.query<{ id: string }>(
          `SELECT id FROM provisioning_tasks WHERE request_id=$1 AND kind='EXTEND'`,
          [renewal.id],
        )
      ).rows;
    if (stage === 'spend') {
      await holdOtherPlan();
      expect(bodyOf(await approveSpend().expect(422)).error).toMatchObject(mismatch('1.7-08'));
      expect(await extendTasks()).toEqual([]);
      await approveSpend([{ requestId: renewal.id, questionCode: '1.7-08', note: 'Both plans are needed' }]).expect(
        200,
      );
    } else {
      await approveSpend().expect(200);
    }
    expect(await h.state(renewal.id)).toBe('AWAITING_EXECUTION');
    const tasks = await extendTasks();
    expect(tasks).toHaveLength(1);
    await h.claim(tasks[0].id).expect(200);
    await h.completeExtension(tasks[0].id, { evidence: 'Extended with the vendor' }).expect(200);
    expect(await h.state(renewal.id)).toBe('COMPLETED');
    expect(await h.successorsOf(assignmentId)).toHaveLength(1);
  });
});
