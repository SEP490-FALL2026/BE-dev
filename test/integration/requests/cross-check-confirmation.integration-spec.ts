import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { PrismaService } from '../../../src/infrastructure/database/prisma.service';
import { NeedDecisionEffects } from '../../../src/modules/requests/need-decision/need-decision-effects.service';
import { bodyOf } from '../../support/api-body';
import {
  buildFundedTicketHead,
  buildTicketWorld,
  setTicketLinePrice,
  type TicketWorld,
} from '../../support/request-ticket-harness';
import { SpendHarness } from '../../support/spend-harness';
import { SpendEffectsService } from '../../../src/modules/requests/spend-effects/spend-effects.service';

const h = new SpendHarness();
let world: TicketWorld;
beforeAll(async () => {
  await h.start();
  world = await buildTicketWorld(h, { budget: { baseMinor: 100_000_000n, reserveMinor: 0n } });
}, 300_000);
afterAll(() => h.stop());

describe('W5a need confirmation (integration, real PostgreSQL; no AI)', () => {
  let heldPlan: string;
  let sequence = 0;
  const db = () => h.ctx.app.get(PrismaService);
  beforeAll(async () => {
    const base = await db().plan.findUniqueOrThrow({ where: { id: world.plans.miro } });
    heldPlan = (
      await db().plan.create({
        data: { ...base, id: randomUUID(), name: 'W5a held editor', normalizedName: 'w5a held editor' },
      })
    ).id;
    await h.groupTogether([world.plans.miro, heldPlan]);
  }, 300_000);

  const fixture = async (holding = true) => {
    const person = await h.staff(world.pDes, `W5A-CFM-${++sequence}`);
    const sent = await h.sent(person, world.plans.miro, { termMonths: 6 });
    const assignmentId = randomUUID();
    if (holding)
      await h.ctx.sql.query(
        `INSERT INTO license_assignments
      (id,organization_id,kind,source,plan_id,employee_id,account_identifier,normalized_account_identifier,valid_from,valid_from_basis,created_by_app_user_id)
      VALUES ($1,$2,'PERSONAL','REQUEST',$3,$4,$5,$5,'2020-01-10','ACTUAL',$6)`,
        [assignmentId, h.seed.organizationId, heldPlan, person.employeeId, `w5a-${sequence}@acme.vn`, h.it1.appUserId],
      );
    return { id: sent.id, assignmentId, employeeId: person.employeeId };
  };
  const decide = (id: string, extra: object = {}) =>
    request(h.server())
      .post(`/api/v1/access-requests/${id}/need-decision`)
      .set(h.as(world.h1.account))
      .send({ decision: 'APPROVE', checklist: h.checklists.yes('1.2'), ...extra });
  const confirmations = (id: string) => [{ requestId: id, questionCode: '1.2-08', note: 'Both editors needed' }];
  const rows = (id: string) => db().decisionChecklist.findMany({ where: { subjectId: id, stepCode: '1.2' } });
  const overrides = (id: string) =>
    db().auditEvent.findMany({ where: { resourceId: id, action: 'ACCESS_REQUEST.CROSS_CHECK_OVERRIDDEN' } });

  it.each(['web', 'mobile'])(
    'requires confirmation on the same %s route, with no writes on the first call',
    async (channel) => {
      const { id, employeeId } = await fixture();
      const first = await decide(id).set('X-Client-Platform', channel).expect(422);
      expect(bodyOf(first).error).toMatchObject({
        code: 'POLICY.CROSS_CHECK_UNCONFIRMED',
        details: {
          mismatches: [
            expect.objectContaining({
              requestId: id,
              questionCode: '1.2-08',
              factCode: 'SAME_GROUP_HELD',
              heldPlanName: 'W5a held editor',
            }),
          ],
        },
      });
      expect(await rows(id)).toEqual([]);
      expect(await overrides(id)).toEqual([]);
      expect(await db().approvalRecord.count({ where: { requestId: id } })).toBe(0);
      expect(await h.state(id)).toBe('PENDING');
      const analysisId = randomUUID();
      await decide(id, { confirmations: confirmations(id), analysisId })
        .set('X-Client-Platform', channel)
        .expect(200);
      expect((await rows(id))[0].answers).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ itemCode: '1.2-08', systemResult: 'FAIL', confirmedNote: 'Both editors needed' }),
        ]),
      );
      expect(await overrides(id)).toEqual([
        expect.objectContaining({
          after: {
            stepCode: '1.2',
            questionCodes: ['1.2-08'],
            decision: 'APPROVE',
            notes: ['Both editors needed'],
            conflicts: [{ employeeId, plans: [{ planId: heldPlan, planName: 'W5a held editor' }] }],
            analysisId,
          },
        }),
      ]);
      const approvalEvents = await db().auditEvent.findMany({
        where: {
          resourceId: (await db().accessRequestStep.findFirstOrThrow({ where: { requestId: id, kind: 'NEED' } })).id,
          action: 'ACCESS_REQUEST.NEED_APPROVED',
        },
      });
      expect(approvalEvents).toHaveLength(1);
      expect(approvalEvents[0].after).toMatchObject({ analysisId });
    },
  );

  it.each(['RETURN', 'REJECT'] as const)(
    'does not require confirmation or create an override on %s',
    async (decision) => {
      const { id } = await fixture();
      await decide(id, { decision, reason: 'Please reconsider' }).expect(200);
      expect(await overrides(id)).toEqual([]);
      expect((await rows(id))[0].answers).not.toEqual(
        expect.arrayContaining([expect.objectContaining({ systemResult: 'FAIL' })]),
      );
    },
  );

  it('accepts a matching confirmation on the first decision and records its conflicting plan', async () => {
    const { id, employeeId } = await fixture();
    await decide(id, { confirmations: confirmations(id) }).expect(200);
    const heldPlans = [{ planId: heldPlan, planName: 'W5a held editor' }];
    expect((await rows(id))[0].answers).toEqual(
      expect.arrayContaining([expect.objectContaining({ itemCode: '1.2-08', systemResult: 'FAIL', heldPlans })]),
    );
    expect((await overrides(id))[0].after).toMatchObject({ conflicts: [{ employeeId, plans: heldPlans }] });
  });

  it('approves a passing request and discards stale confirmation after holdings change', async () => {
    const pass = await fixture(false);
    await decide(pass.id, { confirmations: confirmations(pass.id) }).expect(200);
    expect(await overrides(pass.id)).toEqual([]);
    const changed = await fixture();
    await decide(changed.id).expect(422);
    await h.ctx.sql.query('UPDATE license_assignments SET valid_until=$2::date WHERE id=$1', [
      changed.assignmentId,
      world.today,
    ]);
    await decide(changed.id, { confirmations: confirmations(changed.id) }).expect(200);
    expect(await overrides(changed.id)).toEqual([]);
    expect((await rows(changed.id))[0].answers).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ itemCode: '1.2-08', systemResult: 'PASS', confirmedNote: null }),
      ]),
    );
  });

  it('rolls back decision, checklist and override if effects fail after recording them', async () => {
    const { id } = await fixture();
    const follow = jest
      .spyOn(h.ctx.app.get(NeedDecisionEffects), 'follow')
      .mockRejectedValueOnce(new Error('W5a simulated effect failure'));
    try {
      await decide(id, { confirmations: confirmations(id) }).expect(500);
    } finally {
      follow.mockRestore();
    }
    expect(await rows(id)).toEqual([]);
    expect(await overrides(id)).toEqual([]);
    expect(await db().approvalRecord.count({ where: { requestId: id } })).toBe(0);
    expect(await h.state(id)).toBe('PENDING');
  });
});

describe('W5a spend confirmation (integration, real PostgreSQL; no AI)', () => {
  let heldPlan: string;
  let sequence = 0;
  const db = () => h.ctx.app.get(PrismaService);
  beforeAll(async () => {
    const base = await db().plan.findUniqueOrThrow({ where: { id: world.plans.miro } });
    heldPlan = (
      await db().plan.create({
        data: { ...base, id: randomUUID(), name: 'W5a held spend editor', normalizedName: 'w5a held spend editor' },
      })
    ).id;
    await h.groupTogether([world.plans.miro, heldPlan]);
  }, 300_000);
  const fixture = async () => {
    const { head } = await buildFundedTicketHead(h, world, `W5A-SPEND-${++sequence}`, 100_000_000n);
    const sent = await h.sent(head, world.plans.miro, { termMonths: 1 });
    const assignmentId = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO license_assignments
      (id,organization_id,kind,source,plan_id,employee_id,account_identifier,normalized_account_identifier,valid_from,valid_from_basis,created_by_app_user_id)
      VALUES ($1,$2,'PERSONAL','REQUEST',$3,$4,$5,$5,'2020-01-10','ACTUAL',$6)`,
      [
        assignmentId,
        h.seed.organizationId,
        heldPlan,
        head.employeeId,
        `w5a-spend-${sequence}@acme.vn`,
        h.it1.appUserId,
      ],
    );
    return { id: sent.id, assignmentId, employeeId: head.employeeId };
  };
  const decide = (id: string, extra: object = {}) =>
    request(h.server())
      .post(`/api/v1/access-requests/${id}/spend-approval`)
      .set(h.as(world.c1.account))
      .send({ decision: 'APPROVE', checklist: h.checklists.yes('1.7'), ...extra });
  const confirmations = (id: string) => [{ requestId: id, questionCode: '1.7-08', note: 'Both editors needed' }];
  const rows = (id: string) => db().decisionChecklist.findMany({ where: { subjectId: id, stepCode: '1.7' } });
  const overrides = (id: string) =>
    db().auditEvent.findMany({ where: { resourceId: id, action: 'ACCESS_REQUEST.CROSS_CHECK_OVERRIDDEN' } });
  const approvalEvents = async (id: string, action: string) => {
    const step = await db().accessRequestStep.findFirstOrThrow({ where: { requestId: id, kind: 'SPEND_APPROVAL' } });
    return db().auditEvent.findMany({ where: { resourceId: step.id, action } });
  };

  it.each(['web', 'mobile'])(
    'saves nothing before confirmation, then records FAIL and one override on %s',
    async (channel) => {
      const { id, employeeId } = await fixture();
      const first = await decide(id).set('X-Client-Platform', channel).expect(422);
      expect(bodyOf(first).error).toMatchObject({
        code: 'POLICY.CROSS_CHECK_UNCONFIRMED',
        details: {
          mismatches: [
            expect.objectContaining({
              requestId: id,
              questionCode: '1.7-08',
              factCode: 'SAME_GROUP_HELD',
              heldPlanName: 'W5a held spend editor',
            }),
          ],
        },
      });
      expect(await rows(id)).toEqual([]);
      expect(await overrides(id)).toEqual([]);
      expect(await db().budgetCommitment.count({ where: { requestId: id } })).toBe(0);
      expect(await h.state(id)).toBe('AWAITING_SPEND_DECISION');
      const analysisId = randomUUID();
      await decide(id, { confirmations: confirmations(id), analysisId })
        .set('X-Client-Platform', channel)
        .expect(200);
      expect((await rows(id))[0].answers).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ itemCode: '1.7-08', systemResult: 'FAIL', confirmedNote: 'Both editors needed' }),
        ]),
      );
      expect(await overrides(id)).toEqual([
        expect.objectContaining({
          after: {
            stepCode: '1.7',
            questionCodes: ['1.7-08'],
            decision: 'APPROVE',
            notes: ['Both editors needed'],
            conflicts: [{ employeeId, plans: [{ planId: heldPlan, planName: 'W5a held spend editor' }] }],
            analysisId,
          },
        }),
      ]);
      const regular = await approvalEvents(id, 'ACCESS_REQUEST.SPEND_APPROVED');
      expect(regular).toHaveLength(1);
      expect(regular[0].after).toMatchObject({ analysisId });
      expect(await db().budgetCommitment.count({ where: { requestId: id } })).toBe(1);
    },
  );
  it.each(['RETURN', 'REJECT'] as const)(
    '%s skips confirmation and keeps analysisId in the regular audit only',
    async (decision) => {
      const { id } = await fixture();
      const analysisId = randomUUID();
      await decide(id, { decision, reason: 'Please reconsider', analysisId }).expect(200);
      expect(await overrides(id)).toEqual([]);
      expect(await db().budgetCommitment.count({ where: { requestId: id } })).toBe(0);
      const regular = await approvalEvents(
        id,
        decision === 'RETURN' ? 'ACCESS_REQUEST.SPEND_RETURNED' : 'ACCESS_REQUEST.SPEND_REJECTED',
      );
      expect(regular).toHaveLength(1);
      expect(regular[0].after).toMatchObject({ analysisId });
      expect((await rows(id))[0].answers).not.toEqual(
        expect.arrayContaining([expect.objectContaining({ systemResult: 'FAIL' })]),
      );
    },
  );
  it('ignores a stale confirmation after a holding expires and records PASS', async () => {
    const { id, assignmentId } = await fixture();
    await decide(id).expect(422);
    await h.ctx.sql.query('UPDATE license_assignments SET valid_until=$2::date WHERE id=$1', [
      assignmentId,
      world.today,
    ]);
    await decide(id, { confirmations: confirmations(id) }).expect(200);
    expect(await overrides(id)).toEqual([]);
    expect((await rows(id))[0].answers).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ itemCode: '1.7-08', systemResult: 'PASS', confirmedNote: null }),
      ]),
    );
  });
  it('does not record an override or checklist when a confirmed request fails its budget recheck', async () => {
    const { id } = await fixture();
    await setTicketLinePrice(h, world.plans.miro, '1000000000');
    try {
      await decide(id, { confirmations: confirmations(id) }).expect(409);
    } finally {
      await setTicketLinePrice(h, world.plans.miro, '500000');
    }
    expect(await overrides(id)).toEqual([]);
    expect(await rows(id)).toEqual([]);
    expect(await db().budgetCommitment.count({ where: { requestId: id } })).toBe(0);
    expect(await h.state(id)).toBe('AWAITING_REQUESTER_REVISION');
  });
  it('rolls back the spend record when the hold fails before any audit can be kept', async () => {
    const { id } = await fixture();
    const hold = jest
      .spyOn(h.ctx.app.get(SpendEffectsService), 'hold')
      .mockRejectedValueOnce(new Error('W5a simulated hold failure'));
    try {
      await decide(id, { confirmations: confirmations(id) }).expect(500);
    } finally {
      hold.mockRestore();
    }
    expect(await rows(id)).toEqual([]);
    expect(await overrides(id)).toEqual([]);
    expect(await db().approvalRecord.count({ where: { requestId: id } })).toBe(0);
    expect(await db().budgetCommitment.count({ where: { requestId: id } })).toBe(0);
    expect(await h.state(id)).toBe('AWAITING_SPEND_DECISION');
  });
});
