import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { PrismaService } from '../../../src/infrastructure/database/prisma.service';
import type { TicketNeedResultWire } from '../../../src/modules/requests/request-ticket/request-ticket.dto';
import {
  buildFundedTicketHead,
  buildTicketWorld,
  submitTicket,
  type TicketWorld,
} from '../../support/request-ticket-harness';
import { SpendHarness } from '../../support/spend-harness';

const h = new SpendHarness();
let world: TicketWorld;
beforeAll(async () => {
  await h.start();
  world = await buildTicketWorld(h, { budget: { baseMinor: 100_000_000n, reserveMinor: 0n } });
}, 300_000);
afterAll(() => h.stop());

describe('W5a need ticket confirmation (integration, real PostgreSQL; no AI)', () => {
  const db = () => h.ctx.app.get(PrismaService);

  it('writes no item when one of three mismatches, then approves all three with one confirmed override', async () => {
    const plans = [world.plans.figmaFull, world.plans.miro, world.plans.notion];
    const ticket = await submitTicket(
      h,
      world.e1,
      plans.map((planId) => h.form(planId, { termMonths: 6 })),
    );
    const ids = ticket.items.map((item) => item.requestId);
    const base = await db().plan.findUniqueOrThrow({ where: { id: world.plans.miro } });
    const held = await db().plan.create({
      data: { ...base, id: randomUUID(), name: 'W5a ticket held', normalizedName: 'w5a ticket held' },
    });
    await h.groupTogether([world.plans.miro, held.id]);
    await h.ctx.sql.query(
      `INSERT INTO license_assignments
      (id,organization_id,kind,source,plan_id,employee_id,account_identifier,normalized_account_identifier,valid_from,valid_from_basis,created_by_app_user_id)
      VALUES ($1,$2,'PERSONAL','REQUEST',$3,$4,'w5a-ticket@acme.vn','w5a-ticket@acme.vn','2020-01-10','ACTUAL',$5)`,
      [randomUUID(), h.seed.organizationId, held.id, world.e1.employeeId, h.it1.appUserId],
    );
    const decide = (extra: object = {}) =>
      request(h.server())
        .post(`/api/v1/request-tickets/${ticket.id}/need-decisions`)
        .set(h.as(world.h1.account))
        .send({ requestIds: [...ids].reverse(), decision: 'APPROVE', checklist: h.checklists.yes('1.2'), ...extra });
    const first = h.dataOf<{ results: TicketNeedResultWire[] }>(await decide().expect(200)).results;
    expect(first).toEqual([
      { requestId: ids[0], outcome: 'SKIPPED', reason: 'CROSS_CHECK_PENDING' },
      {
        requestId: ids[1],
        outcome: 'SKIPPED',
        reason: 'CROSS_CHECK_UNCONFIRMED',
        mismatches: [
          expect.objectContaining({
            questionCode: '1.2-08',
            factCode: 'SAME_GROUP_HELD',
            heldPlanName: 'W5a ticket held',
          }),
        ],
      },
      { requestId: ids[2], outcome: 'SKIPPED', reason: 'CROSS_CHECK_PENDING' },
    ]);
    expect(await db().decisionChecklist.count({ where: { subjectId: { in: ids } } })).toBe(0);
    expect(await db().approvalRecord.count({ where: { requestId: { in: ids } } })).toBe(0);
    expect(await Promise.all(ids.map((id) => h.state(id)))).toEqual(['PENDING', 'PENDING', 'PENDING']);
    const second = h.dataOf<{ results: TicketNeedResultWire[] }>(
      await decide({ confirmations: [{ requestId: ids[1], questionCode: '1.2-08' }] }).expect(200),
    ).results;
    expect(second).toEqual(ids.map((requestId) => ({ requestId, outcome: 'APPROVED', reason: null })));
    expect(await db().decisionChecklist.count({ where: { subjectId: { in: ids } } })).toBe(3);
    expect(
      await db().auditEvent.findMany({
        where: { resourceId: { in: ids }, action: 'ACCESS_REQUEST.CROSS_CHECK_OVERRIDDEN' },
      }),
    ).toEqual([
      expect.objectContaining({
        resourceId: ids[1],
        after: {
          stepCode: '1.2',
          questionCodes: ['1.2-08'],
          decision: 'APPROVE',
          notes: [null],
          conflicts: [{ employeeId: world.e1.employeeId, plans: [{ planId: held.id, planName: 'W5a ticket held' }] }],
        },
      }),
    ]);
  });
});

describe('W5a spend ticket and batch confirmation (integration, real PostgreSQL; no AI)', () => {
  let heldPlan: string;
  let sequence = 0;
  const db = () => h.ctx.app.get(PrismaService);
  beforeAll(async () => {
    const base = await db().plan.findUniqueOrThrow({ where: { id: world.plans.miro } });
    heldPlan = (
      await db().plan.create({
        data: { ...base, id: randomUUID(), name: 'W5a multi held editor', normalizedName: 'w5a multi held editor' },
      })
    ).id;
    await h.groupTogether([world.plans.miro, heldPlan]);
  }, 300_000);
  const fixture = async (oneStep: boolean) => {
    sequence += 1;
    const requester = oneStep
      ? (await buildFundedTicketHead(h, world, `W5A-MULTI-${sequence}`, 100_000_000n)).head
      : await h.staff(world.pDes, `W5A-MULTI-${sequence}`);
    const ticket = await submitTicket(
      h,
      requester,
      [world.plans.figmaFull, world.plans.miro, world.plans.notion].map((planId) => h.form(planId, { termMonths: 1 })),
    );
    const ids = ticket.items.map((item) => item.requestId);
    let batchId: string | null = null;
    if (!oneStep) {
      for (const id of ids) await h.decide(id, { decision: 'APPROVE' }, world.h1.account).expect(200);
      batchId = h.dataOf<{ batch: { id: string } }>(await h.sendOn(ids, world.h1.account).expect(201)).batch.id;
    }
    await h.ctx.sql.query(
      `INSERT INTO license_assignments
      (id,organization_id,kind,source,plan_id,employee_id,account_identifier,normalized_account_identifier,valid_from,valid_from_basis,created_by_app_user_id)
      VALUES ($1,$2,'PERSONAL','REQUEST',$3,$4,$5,$5,'2020-01-10','ACTUAL',$6)`,
      [
        randomUUID(),
        h.seed.organizationId,
        heldPlan,
        requester.employeeId,
        `w5a-multi-${sequence}@acme.vn`,
        h.it1.appUserId,
      ],
    );
    return { ticketId: ticket.id, ids, batchId };
  };
  const overrideRows = (ids: string[]) =>
    db().auditEvent.findMany({ where: { resourceId: { in: ids }, action: 'ACCESS_REQUEST.CROSS_CHECK_OVERRIDDEN' } });
  const checklists = (ids: string[]) =>
    db().decisionChecklist.findMany({ where: { subjectId: { in: ids }, stepCode: '1.7' } });

  it.each([true, false])(
    'writes no selected spend item until confirmation, preserving ticket/batch order (oneStep=%s)',
    async (oneStep) => {
      const { ticketId, batchId, ids } = await fixture(oneStep);
      const ordered = oneStep ? ids : [...ids].reverse();
      const post = (extra: object = {}) =>
        request(h.server())
          .post(
            oneStep
              ? `/api/v1/request-tickets/${ticketId}/spend-decisions`
              : `/api/v1/spend-batches/${batchId}/decisions`,
          )
          .set(h.as(world.c1.account))
          .send({ requestIds: [...ids].reverse(), decision: 'APPROVE', checklist: h.checklists.yes('1.7'), ...extra });
      const first = h.dataOf<{ results: { requestId: string; reason: string; mismatches?: unknown[] }[] }>(
        await post().expect(200),
      ).results;
      expect(first.map((item) => item.requestId)).toEqual(ordered);
      expect(first.map((item) => item.reason)).toEqual([
        'CROSS_CHECK_PENDING',
        'CROSS_CHECK_UNCONFIRMED',
        'CROSS_CHECK_PENDING',
      ]);
      expect(first[1].mismatches).toEqual([
        expect.objectContaining({
          questionCode: '1.7-08',
          factCode: 'SAME_GROUP_HELD',
          heldPlanName: 'W5a multi held editor',
        }),
      ]);
      expect(first[0]).not.toHaveProperty('mismatches');
      expect(first[2]).not.toHaveProperty('mismatches');
      expect(await checklists(ids)).toEqual([]);
      expect(await overrideRows(ids)).toEqual([]);
      expect(await db().budgetCommitment.count({ where: { requestId: { in: ids } } })).toBe(0);
      expect(await Promise.all(ids.map((id) => h.state(id)))).toEqual([
        'AWAITING_SPEND_DECISION',
        'AWAITING_SPEND_DECISION',
        'AWAITING_SPEND_DECISION',
      ]);
      const analysisId = randomUUID();
      const employeeId: unknown = expect.any(String);
      const second = h.dataOf<{ results: unknown[] }>(
        await post({ confirmations: [{ requestId: ids[1], questionCode: '1.7-08' }], analysisId }).expect(200),
      ).results;
      expect(second).toEqual(ordered.map((requestId) => ({ requestId, outcome: 'APPROVED', reason: null })));
      expect(await checklists(ids)).toHaveLength(3);
      expect(await overrideRows(ids)).toEqual([
        expect.objectContaining({
          resourceId: ids[1],
          after: {
            stepCode: '1.7',
            questionCodes: ['1.7-08'],
            decision: 'APPROVE',
            notes: [null],
            analysisId,
            conflicts: [
              {
                employeeId,
                plans: [{ planId: heldPlan, planName: 'W5a multi held editor' }],
              },
            ],
          },
        }),
      ]);
      expect(await db().budgetCommitment.count({ where: { requestId: { in: ids } } })).toBe(3);
    },
  );
  it('returns the whole held batch without cross-checking or confirmations and keeps analysisId', async () => {
    const { ids, batchId } = await fixture(false);
    const analysisId = randomUUID();
    const response = await request(h.server())
      .post(`/api/v1/spend-batches/${batchId}/decisions`)
      .set(h.as(world.c1.account))
      .send({ decision: 'RETURN', reason: 'Please clarify', checklist: h.checklists.yes('1.7'), analysisId })
      .expect(200);
    const returned = h.dataOf<{ results: { requestId: string }[] }>(response).results;
    expect(returned.sort((a, b) => a.requestId.localeCompare(b.requestId))).toEqual(
      [...ids]
        .sort((a, b) => a.localeCompare(b))
        .map((requestId) => ({ requestId, outcome: 'RETURNED', reason: null })),
    );
    expect(await overrideRows(ids)).toEqual([]);
    expect(await db().budgetCommitment.count({ where: { requestId: { in: ids } } })).toBe(0);
    const steps = await db().accessRequestStep.findMany({ where: { requestId: { in: ids }, kind: 'SPEND_APPROVAL' } });
    const audits = await db().auditEvent.findMany({
      where: { resourceId: { in: steps.map((step) => step.id) }, action: 'ACCESS_REQUEST.SPEND_RETURNED' },
    });
    expect(audits).toHaveLength(3);
    for (const event of audits) expect(event.after).toMatchObject({ analysisId });
  });
});
