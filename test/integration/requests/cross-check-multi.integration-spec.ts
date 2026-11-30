import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { PrismaService } from '../../../src/infrastructure/database/prisma.service';
import type { TicketNeedResultWire } from '../../../src/modules/requests/request-ticket/request-ticket.dto';
import { buildTicketWorld, submitTicket, type TicketWorld } from '../../support/request-ticket-harness';
import { SpendHarness } from '../../support/spend-harness';

describe('W5a need ticket confirmation (integration, real PostgreSQL; no AI)', () => {
  const h = new SpendHarness();
  let world: TicketWorld;
  const db = () => h.ctx.app.get(PrismaService);
  beforeAll(async () => {
    await h.start();
    world = await buildTicketWorld(h);
  }, 300_000);
  afterAll(() => h.stop());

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
        after: { stepCode: '1.2', questionCodes: ['1.2-08'], decision: 'APPROVE', notes: [null] },
      }),
    ]);
  });
});
