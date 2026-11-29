import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { PgRelay } from '../../support/pg-relay';
import { QueryCounter, dataStatements } from '../../support/query-count';
import type { Person } from '../../support/request-harness';
import { SpendHarness } from '../../support/spend-harness';
import { buildTicketWorld, submitTicket, type TicketWorld } from '../../support/request-ticket-harness';

const h = new SpendHarness();

describe('GET /request-tickets/:id and GET /access-requests/:id ticketRef/latestReply integration', () => {
  let relay: PgRelay;
  let counter: QueryCounter;
  let world: TicketWorld;

  beforeAll(async () => {
    await h.start({
      appDatabaseUrl: async (directUrl) => {
        const url = new URL(directUrl);
        relay = await PgRelay.start(url.hostname, Number(url.port || 5432));
        url.port = String(relay.port);
        return url.toString();
      },
    });
    counter = QueryCounter.on(relay);
    world = await buildTicketWorld(h);
  }, 240000);

  afterAll(async () => {
    await h.stop();
    await relay?.stop();
  });

  const returnAndReply = async (id: string, requester: Person, note: string) => {
    await h.decide(id, { decision: 'RETURN', reason: 'Specify the project' }, world.h1.account).expect(200);
    await request(h.server())
      .post('/api/v1/access-requests/' + id + '/resubmission')
      .set(h.as(requester.account))
      .send({ replyNote: note })
      .expect(200);
  };

  const completeGrant = async (requestId: string, planId: string) => {
    await h.decide(requestId, { decision: 'APPROVE' }, world.h1.account).expect(200);
    await h.sendOn([requestId], world.h1.account).expect(201);
    await h.decideSpend(requestId, { decision: 'APPROVE' }, world.c1.account).expect(200);
    const subscriptionId = (
      await h.ctx.sql.query<{ subscription_id: string }>(
        'SELECT subscription_id FROM subscription_lines WHERE plan_id = $1',
        [planId],
      )
    ).rows[0].subscription_id;
    const { task } = h.dataOf<{ task: { id: string } }>(
      await request(h.server())
        .post('/api/v1/provisioning-tasks')
        .set(h.as(world.it1))
        .send({ requestId, subscriptionId })
        .expect(201),
    );
    await request(h.server())
      .post('/api/v1/provisioning-tasks/' + task.id + '/complete')
      .set(h.as(world.it1))
      .send({ evidence: 'Invited to the design workspace' })
      .expect(200);
  };

  it('returns visible ticket items, ticket-wide IN_PROGRESS/DONE status, latestReply, and ticketRef on accessRequestGet', async () => {
    const outsider = await h.staff(world.other, 'OUT-1');
    const standaloneRequester = await h.staff(world.pDes, 'VIEW-SINGLE');
    const standalone = await h.sent(standaloneRequester, world.plans.figmaFull, { termMonths: 3 });
    const requester = await h.staff(world.pDes, 'VIEW-MIXED');
    const {
      id: ticketId,
      items: [{ requestId: r1 }, { requestId: r2 }, { requestId: r3 }],
    } = await submitTicket(h, requester, [
      h.form(world.plans.figmaFull, { termMonths: 3 }),
      h.form(world.plans.miro, { termMonths: 3 }),
      h.form(world.plans.notion, { termMonths: 3 }),
    ]);
    await h.decide(r2, { decision: 'REJECT', reason: 'Not needed' }, world.h1.account).expect(200);
    await returnAndReply(r3, requester, 'dùng cho dự án X, 3 tháng');
    await h.decide(r3, { decision: 'APPROVE' }, world.h1.account).expect(200);
    await h.sendOn([r3], world.h1.account).expect(201);

    const approverView = await request(h.server())
      .get(`/api/v1/request-tickets/${ticketId}`)
      .set(h.as(world.c1.account))
      .expect(200);

    const approverTicket = h.dataOf<{
      ticket: {
        status: string;
        items: { position: number; requestId: string; latestReply: { note: string } | null }[];
      };
    }>(approverView).ticket;
    expect(approverTicket.status).toBe('IN_PROGRESS');
    expect(approverTicket.items).toHaveLength(1);
    expect(approverTicket.items[0].requestId).toBe(r3);
    expect(approverTicket.items[0].latestReply?.note).toBe('dùng cho dự án X, 3 tháng');

    await completeGrant(r1, world.plans.figmaFull);

    const headView = await request(h.server())
      .get(`/api/v1/request-tickets/${ticketId}`)
      .set(h.as(world.h1.account))
      .expect(200);

    const headTicket = h.dataOf<{
      ticket: {
        id: string;
        status: string;
        items: { position: number; requestId: string; state: string; latestReply: { note: string } | null }[];
      };
    }>(headView).ticket;
    expect(headTicket.id).toBe(ticketId);
    expect(headTicket.status).toBe('IN_PROGRESS');
    expect(headTicket.items.map((item) => ({ position: item.position, state: item.state }))).toEqual([
      { position: 1, state: 'COMPLETED' },
      { position: 2, state: 'REJECTED' },
      { position: 3, state: 'AWAITING_SPEND_DECISION' },
    ]);
    expect(headTicket.items[0].latestReply).toBeNull();
    expect(headTicket.items[2].latestReply?.note).toBe('dùng cho dự án X, 3 tháng');

    const outsiderRes = await request(h.server())
      .get(`/api/v1/request-tickets/${ticketId}`)
      .set(h.as(outsider.account))
      .expect(404);
    expect(h.codeOf(outsiderRes)).toBe('REQUEST_TICKET.NOT_FOUND');

    const missingRes = await request(h.server())
      .get(`/api/v1/request-tickets/${randomUUID()}`)
      .set(h.as(world.h1.account))
      .expect(404);
    expect(h.codeOf(missingRes)).toBe('REQUEST_TICKET.NOT_FOUND');

    const r3Detail = await request(h.server())
      .get(`/api/v1/access-requests/${r3}`)
      .set(h.as(world.h1.account))
      .expect(200);
    const r3Data = h.dataOf<{
      request: {
        ticketRef: { id: string; position: number; itemCount: number } | null;
        latestReply: { note: string } | null;
      };
    }>(r3Detail).request;
    expect(r3Data.ticketRef).toEqual({ id: ticketId, position: 3, itemCount: 3 });
    expect(r3Data.latestReply?.note).toBe('dùng cho dự án X, 3 tháng');

    const standaloneDetail = await request(h.server())
      .get(`/api/v1/access-requests/${standalone.id}`)
      .set(h.as(world.h1.account))
      .expect(200);
    const standaloneData = h.dataOf<{
      request: { ticketRef: unknown; latestReply: unknown };
    }>(standaloneDetail).request;
    expect(standaloneData.ticketRef).toBeNull();
    expect(standaloneData.latestReply).toBeNull();

    const doneRequester = await h.staff(world.pDes, 'VIEW-DONE');
    const doneTicket = await submitTicket(h, doneRequester, [
      h.form(world.plans.figmaFull, { termMonths: 3 }),
      h.form(world.plans.miro, { termMonths: 3 }),
      h.form(world.plans.notion, { termMonths: 3 }),
    ]);
    const [completed, rejected, withdrawn] = doneTicket.items;
    await completeGrant(completed.requestId, world.plans.figmaFull);
    await h.decide(rejected.requestId, { decision: 'REJECT', reason: 'Not needed' }, world.h1.account).expect(200);
    await request(h.server())
      .post('/api/v1/access-requests/' + withdrawn.requestId + '/withdraw')
      .set(h.as(doneRequester.account))
      .send({})
      .expect(200);

    const doneView = await request(h.server())
      .get(`/api/v1/request-tickets/${doneTicket.id}`)
      .set(h.as(world.h1.account))
      .expect(200);
    expect(h.dataOf<{ ticket: { status: string } }>(doneView).ticket.status).toBe('DONE');
  }, 180000);

  it('GET /request-tickets/:id runs a constant number of SQL statements regardless of item and reply count', async () => {
    const oneRequester = await h.staff(world.pDes, 'VIEW-ONE');
    const one = await submitTicket(h, oneRequester, [h.form(world.plans.figmaFull, { termMonths: 3 })]);
    await returnAndReply(one.items[0].requestId, oneRequester, 'One item reply');

    const threeRequester = await h.staff(world.pDes, 'VIEW-THREE');
    const three = await submitTicket(h, threeRequester, [
      h.form(world.plans.figmaFull, { termMonths: 3 }),
      h.form(world.plans.miro, { termMonths: 3 }),
      h.form(world.plans.notion, { termMonths: 3 }),
    ]);
    for (const item of three.items) await returnAndReply(item.requestId, threeRequester, 'Reply ' + item.position);

    for (const [oneAccount, threeAccount] of [
      [oneRequester.account, threeRequester.account],
      [world.h1.account, world.h1.account],
    ]) {
      const oneRead = await counter.run(() =>
        request(h.server()).get(`/api/v1/request-tickets/${one.id}`).set(h.as(oneAccount)).expect(200),
      );
      const threeRead = await counter.run(() =>
        request(h.server()).get(`/api/v1/request-tickets/${three.id}`).set(h.as(threeAccount)).expect(200),
      );
      expect(dataStatements(threeRead.statements).length).toBe(dataStatements(oneRead.statements).length);
      expect(h.dataOf<{ ticket: { items: unknown[] } }>(threeRead.result).ticket.items).toHaveLength(3);
    }
  }, 180000);
});
