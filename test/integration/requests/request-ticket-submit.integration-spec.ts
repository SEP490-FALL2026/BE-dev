import request from 'supertest';
import { OBJECT_STORAGE } from '../../../src/infrastructure/object-storage/object-storage.port';
import { bodyOf } from '../../support/api-body';
import type { ApiAccount } from '../../support/api-accounts';
import { Barrier } from '../../support/concurrency-harness';
import { declareApplication, declarePlan, declareSubscription } from '../../support/builders/catalog.builder';
import { createDepartment } from '../../support/builders/organization.builder';
import { FakeObjectStorage } from '../../support/fake-object-storage';
import { RequestHarness, type Department } from '../../support/request-harness';
import { buildTicketWorld, type TicketWorld } from '../../support/request-ticket-harness';
import { NO } from '../../support/subscription-http-harness';

const h = new RequestHarness();

interface TicketWireItem {
  position: number;
  requestId: string;
  plan: { id: string; name: string };
  state: string;
  termMonths: number | null;
  routingMode: string;
  latestReply: unknown;
}

interface TicketWire {
  id: string;
  requester: { employeeId: string; employeeCode: string; fullName: string };
  department: { id: string; code: string; name: string };
  submittedAt: string;
  status: string;
  items: TicketWireItem[];
}

describe('POST /api/v1/request-tickets (§7.2 & §11.3 #1, real PostgreSQL)', () => {
  let world: TicketWorld;
  let k2AnnualPlan: string;
  let k2MonthlyPlan: string;

  beforeAll(async () => {
    await h.start({ providerOverrides: [{ token: OBJECT_STORAGE, useValue: new FakeObjectStorage() }] });
    world = await buildTicketWorld(h);

    const l1App = await declareApplication(h.ctx, world.it1.accessToken, {
      name: 'Figma L1 Suite',
      kind: 'SAAS',
      vendorName: 'Figma L1 Vendor',
      dataSensitivity: 'LOW',
      communication: NO,
    });
    const appRow = h.dataOf<{ vendor: { id: string; name: string } | null }>(
      await request(h.server()).get(`/api/v1/applications/${l1App}`).set(h.as(world.it1)).expect(200),
    );
    const workspaceId = h.dataOf<{ id: string }>(
      await request(h.server())
        .post('/api/v1/workspaces')
        .set(h.as(world.it1))
        .send({ vendorId: appRow.vendor!.id, name: appRow.vendor!.name })
        .expect(201),
    ).id;
    k2AnnualPlan = await declarePlan(h.ctx, world.it1.accessToken, {
      applicationId: l1App,
      name: 'Figma L1 — Annual',
      provisioningType: 'K2',
      pricingModel: 'PER_SEAT',
      controlLevel: 'FULL',
    });
    const l1MonthlyApp = await declareApplication(h.ctx, world.it1.accessToken, {
      name: 'Figma L1 Monthly',
      kind: 'SAAS',
      vendorName: 'Figma L1 Monthly',
      dataSensitivity: 'LOW',
      communication: NO,
    });
    const monthlyAppRow = h.dataOf<{ vendor: { id: string; name: string } | null }>(
      await request(h.server()).get(`/api/v1/applications/${l1MonthlyApp}`).set(h.as(world.it1)).expect(200),
    );
    const monthlyWorkspaceId = h.dataOf<{ id: string }>(
      await request(h.server())
        .post('/api/v1/workspaces')
        .set(h.as(world.it1))
        .send({ vendorId: monthlyAppRow.vendor!.id, name: monthlyAppRow.vendor!.name })
        .expect(201),
    ).id;
    k2MonthlyPlan = await declarePlan(h.ctx, world.it1.accessToken, {
      applicationId: l1MonthlyApp,
      name: 'Figma L1 — Monthly',
      provisioningType: 'K2',
      pricingModel: 'PER_SEAT',
      controlLevel: 'FULL',
    });
    await declareSubscription(h.ctx, world.it1.accessToken, {
      planId: k2AnnualPlan,
      workspaceId,
      kind: 'TERM',
      billingCycle: 'ANNUAL',
      purchasedQuantity: 20,
      unitPrice: { amount: '6000000', currency: 'VND' },
      startDate: `${world.year}-01-01`,
      endDate: `${world.year}-12-31`,
    });
    await declareSubscription(h.ctx, world.it1.accessToken, {
      planId: k2MonthlyPlan,
      workspaceId: monthlyWorkspaceId,
      kind: 'TERM',
      billingCycle: 'MONTHLY',
      purchasedQuantity: 20,
      unitPrice: { amount: '600000', currency: 'VND' },
      startDate: `${world.year}-01-01`,
      endDate: `${world.year}-12-31`,
    });
  }, 240000);

  afterAll(async () => {
    jest.restoreAllMocks();
    await h.stop();
  });

  const postTicket = (account: string | ApiAccount | null, items: unknown[]) => {
    const req = request(h.server()).post('/api/v1/request-tickets');
    if (typeof account === 'string') req.set({ Authorization: `Bearer ${account}` });
    else if (account) req.set(h.as(account));
    return req.send({ items });
  };

  const withdrawSingle = (id: string, account: ApiAccount) =>
    request(h.server()).post(`/api/v1/access-requests/${id}/withdraw`).set(h.as(account)).send({});

  const countRequestsFor = async (employeeId: string): Promise<number> => {
    const { rows } = await h.ctx.sql.query<{ count: string }>(
      `SELECT count(*)::text AS count FROM access_requests WHERE requester_employee_id = $1`,
      [employeeId],
    );
    return Number(rows[0].count);
  };

  const countTicketsFor = async (employeeId: string): Promise<number> => {
    const { rows } = await h.ctx.sql.query<{ count: string }>(
      `SELECT count(*)::text AS count FROM request_tickets WHERE requester_employee_id = $1`,
      [employeeId],
    );
    return Number(rows[0].count);
  };

  const nextMonday = async (): Promise<string> =>
    (
      await h.ctx.sql.query<{ monday: string }>(
        `SELECT (date_trunc('week', now() AT TIME ZONE o.time_zone) + interval '7 days')::date::text AS monday
           FROM organizations o WHERE o.id = $1`,
        [h.seed.organizationId],
      )
    ).rows[0].monday;

  it('§7.2 A: submits 3 paid items with positions 1..3, monthly_price_minor saved, and audit REQUEST_TICKET.SUBMITTED', async () => {
    const emp = await h.staff(world.pDes, 'W4-SUB-A');
    const res = await postTicket(emp.account, [
      { planId: world.plans.figmaFull, businessReason: 'Design work', termMonths: 3 },
      { planId: world.plans.miro, businessReason: 'Workshop board', termMonths: 4 },
      { planId: world.plans.notion, businessReason: 'Docs & wiki', termMonths: 5 },
    ]).expect(201);

    expect(bodyOf(res).message).toBe('REQUEST_TICKET.SUBMITTED');
    const ticket = h.dataOf<{ ticket: TicketWire }>(res).ticket;
    expect(ticket.status).toBe('IN_PROGRESS');
    expect(ticket.items.map((item) => item.position)).toEqual([1, 2, 3]);
    expect(ticket).not.toHaveProperty('amountMinor');
    expect(ticket).not.toHaveProperty('totalAmount');

    const { rows: reqRows } = await h.ctx.sql.query<{
      id: string;
      ticket_position: number;
      monthly_price_minor: string;
      need_assignee: string | null;
    }>(
      `SELECT ar.id, ar.ticket_position, ar.monthly_price_minor::text, s.assignee_employee_id AS need_assignee
         FROM access_requests ar
         JOIN access_request_steps s ON s.request_id = ar.id AND s.kind = 'NEED'
        WHERE ar.ticket_id = $1
        ORDER BY ar.ticket_position`,
      [ticket.id],
    );
    expect(reqRows.map((row) => [row.ticket_position, row.monthly_price_minor, row.need_assignee])).toEqual([
      [1, '600000', world.h1.employeeId],
      [2, '500000', world.h1.employeeId],
      [3, '300000', world.h1.employeeId],
    ]);

    const { rows: auditRows } = await h.ctx.sql.query<{
      action: string;
      resource_type: string;
      after: { requestIds: string[]; planIds: string[] };
    }>(
      `SELECT action, resource_type, after
         FROM audit_events
        WHERE resource_id = $1 AND action = 'REQUEST_TICKET.SUBMITTED'`,
      [ticket.id],
    );
    expect(auditRows).toEqual([
      {
        action: 'REQUEST_TICKET.SUBMITTED',
        resource_type: 'REQUEST_TICKET',
        after: {
          requestIds: ticket.items.map((item) => item.requestId),
          planIds: [world.plans.figmaFull, world.plans.miro, world.plans.notion],
        },
      },
    ]);
  });

  it('§7.2 B & Trọng tâm 2: 7 and 20 items return TOO_MANY_ITEMS, 0 and 21 return VALIDATION_ERROR, 6 items succeed', async () => {
    const emp = await h.staff(world.pDes, 'W4-SUB-B');
    const sixPlans = [
      world.plans.figmaFull,
      world.plans.figmaDev,
      world.plans.miro,
      world.plans.notion,
      world.plans.slack,
      k2MonthlyPlan,
    ];

    const res7 = await postTicket(
      emp.account,
      [...sixPlans, k2AnnualPlan].map((planId) => ({ planId, businessReason: 'Need', termMonths: 2 })),
    ).expect(422);
    expect(h.codeOf(res7)).toBe('REQUEST_TICKET.TOO_MANY_ITEMS');
    expect(h.detailsOf(res7)).toEqual({ max: 6, count: 7 });

    const res20 = await postTicket(
      emp.account,
      Array.from({ length: 20 }, () => ({ planId: world.plans.figmaFull, businessReason: 'Need', termMonths: 2 })),
    ).expect(422);
    expect(h.codeOf(res20)).toBe('REQUEST_TICKET.TOO_MANY_ITEMS');
    expect(h.detailsOf(res20)).toEqual({ max: 6, count: 20 });

    const res0 = await postTicket(emp.account, []).expect(422);
    expect(h.codeOf(res0)).toBe('VALIDATION_ERROR');

    const res21 = await postTicket(
      emp.account,
      Array.from({ length: 21 }, () => ({ planId: world.plans.figmaFull, businessReason: 'Need', termMonths: 2 })),
    ).expect(422);
    expect(h.codeOf(res21)).toBe('VALIDATION_ERROR');
    expect(await countRequestsFor(emp.employeeId)).toBe(0);

    const res6 = await postTicket(
      emp.account,
      sixPlans.map((planId) => ({ planId, businessReason: 'All six', termMonths: 2 })),
    ).expect(201);
    expect(h.dataOf<{ ticket: TicketWire }>(res6).ticket.items).toHaveLength(6);
  });

  it('§7.2 C: blank businessReason on item #2 fails VALIDATION_ERROR with path items.1.businessReason and writes 0 requests', async () => {
    const emp = await h.staff(world.pDes, 'W4-SUB-C');
    const res = await postTicket(emp.account, [
      { planId: world.plans.figmaFull, businessReason: 'Valid', termMonths: 3 },
      { planId: world.plans.miro, businessReason: '   ', termMonths: 3 },
    ]).expect(422);

    expect(h.codeOf(res)).toBe('VALIDATION_ERROR');
    expect(h.detailsOf(res)).toEqual({ issues: [{ code: 'too_small', path: 'items.1.businessReason' }] });
    expect(await countRequestsFor(emp.employeeId)).toBe(0);
  });

  it('§7.2 D, E, F, O, M, N: refuses non-paid, duplicate planId, device-bound, wrong K1 term; allows same-app plans and L-1 annual+monthly', async () => {
    const emp = await h.staff(world.pDes, 'W4-SUB-DEF');

    const resD = await postTicket(emp.account, [
      { planId: world.plans.figmaFull, businessReason: 'Paid', termMonths: 3 },
      { planId: world.plans.k5Internal, businessReason: 'Internal free' },
    ]).expect(422);
    expect(h.codeOf(resD)).toBe('REQUEST_TICKET.ITEMS_REFUSED');
    expect(h.detailsOf(resD)).toEqual({
      items: [{ position: 2, planId: world.plans.k5Internal, reason: 'NOT_PAID_IN_CATALOG' }],
    });

    const empHeldK5 = await h.staff(world.pDes, 'W4-SUB-D2');
    await h.hold('W4-SUB-D2', world.plans.k5Internal);
    const { rows: heldK5 } = await h.ctx.sql.query<{ source: string }>(
      'SELECT source FROM license_assignments WHERE employee_id = $1 AND plan_id = $2 AND organization_id = $3 AND valid_until IS NULL',
      [empHeldK5.employeeId, world.plans.k5Internal, h.seed.organizationId],
    );
    expect(heldK5).toEqual([{ source: 'BASELINE' }]);
    const resHeldK5 = await postTicket(empHeldK5.account, [
      { planId: world.plans.figmaFull, businessReason: 'Paid', termMonths: 3 },
      { planId: world.plans.k5Internal, businessReason: 'Held internal free' },
    ]).expect(422);
    expect(h.codeOf(resHeldK5)).toBe('REQUEST_TICKET.ITEMS_REFUSED');
    expect(h.detailsOf(resHeldK5)).toEqual({
      items: [{ position: 2, planId: world.plans.k5Internal, reason: 'NOT_PAID_IN_CATALOG' }],
    });
    expect(await countTicketsFor(empHeldK5.employeeId)).toBe(0);
    expect(await countRequestsFor(empHeldK5.employeeId)).toBe(0);

    const resE = await postTicket(emp.account, [
      { planId: world.plans.figmaFull, businessReason: 'One', termMonths: 3 },
      { planId: world.plans.figmaFull, businessReason: 'Two', termMonths: 3 },
    ]).expect(422);
    expect(h.codeOf(resE)).toBe('REQUEST_TICKET.ITEMS_REFUSED');
    expect(h.detailsOf(resE)).toEqual({
      items: [{ position: 2, planId: world.plans.figmaFull, reason: 'DUPLICATE_IN_TICKET', duplicateOfPosition: 1 }],
    });

    const resM = await postTicket(emp.account, [
      { planId: world.plans.figmaFull, businessReason: 'Paid', termMonths: 3 },
      { planId: world.plans.k4DeviceKey, businessReason: 'Device key' },
    ]).expect(422);
    expect(h.codeOf(resM)).toBe('REQUEST_TICKET.ITEMS_REFUSED');
    expect(h.detailsOf(resM)).toEqual({
      items: [{ position: 2, planId: world.plans.k4DeviceKey, reason: 'PLAN_BOUND_TO_DEVICE' }],
    });

    const resNBad = await postTicket(emp.account, [
      { planId: world.plans.figmaFull, businessReason: 'Paid', termMonths: 3 },
      { planId: world.plans.k1Annual, businessReason: 'Annual', termMonths: 6 },
    ]).expect(422);
    expect(h.codeOf(resNBad)).toBe('REQUEST_TICKET.ITEMS_REFUSED');
    expect(h.detailsOf(resNBad)).toEqual({
      items: [{ position: 2, planId: world.plans.k1Annual, reason: 'K1_ANNUAL_TERM_FIXED' }],
    });
    expect(await countRequestsFor(emp.employeeId)).toBe(0);

    const resF = await postTicket(emp.account, [
      { planId: world.plans.figmaFull, businessReason: 'Full seat', termMonths: 3 },
      { planId: world.plans.figmaDev, businessReason: 'Dev seat', termMonths: 3 },
    ]).expect(201);
    expect(h.dataOf<{ ticket: TicketWire }>(resF).ticket.items).toHaveLength(2);

    const resO = await postTicket(emp.account, [
      { planId: k2AnnualPlan, businessReason: 'Annual L-1', termMonths: 3 },
      { planId: k2MonthlyPlan, businessReason: 'Monthly L-1', termMonths: 3 },
    ]).expect(201);
    expect(h.dataOf<{ ticket: TicketWire }>(resO).ticket.items).toHaveLength(2);

    const resNOk = await postTicket(emp.account, [
      { planId: world.plans.miro, businessReason: 'Miro', termMonths: 3 },
      { planId: world.plans.k1Annual, businessReason: 'K1 12m', termMonths: 12 },
    ]).expect(201);
    expect(h.dataOf<{ ticket: TicketWire }>(resNOk).ticket.items).toHaveLength(2);
  });

  it('§7.2 G, H, I: enforces HAS_ACCESS, HAS_OPEN_REQUEST, and cumulative GH-2 weekly limit', async () => {
    await h.enforceRequestLimits();
    await h.setParameter('REQUEST_OPEN_NEW_LIMIT', 10).expect(200);
    try {
      // Case G: sent 8 + holds Figma -> #3 HAS_ACCESS; dropping Figma reaches 10; next 1-item ticket hits OPEN_LIMIT_REACHED.
      const empG = await h.staff(world.pDes, 'W4-SUB-G');
      const { rows: figmaSubs } = await h.ctx.sql.query<{ id: string }>(
        `SELECT id FROM subscriptions WHERE plan_id = $1 ORDER BY created_at ASC, id ASC LIMIT 1`,
        [world.plans.figmaFull],
      );
      await h.written({ subscriptionId: figmaSubs[0].id }, [
        { employee_code: 'W4-SUB-G', account_identifier: 'w4-sub-g@acme.vn' },
      ]);
      for (let i = 0; i < 8; i += 1) {
        const single = await h.sent(empG, world.plans.slack, { termMonths: 1 });
        await withdrawSingle(single.id, empG.account).expect(200);
      }

      const resGRefused = await postTicket(empG.account, [
        { planId: world.plans.miro, businessReason: 'Miro', termMonths: 2 },
        { planId: world.plans.notion, businessReason: 'Notion', termMonths: 2 },
        { planId: world.plans.figmaFull, businessReason: 'Held Figma', termMonths: 2 },
      ]).expect(422);
      expect(h.codeOf(resGRefused)).toBe('REQUEST_TICKET.ITEMS_REFUSED');
      expect(h.detailsOf(resGRefused)).toEqual({
        items: [{ position: 3, planId: world.plans.figmaFull, reason: 'HAS_ACCESS' }],
      });

      await postTicket(empG.account, [
        { planId: world.plans.miro, businessReason: 'Miro', termMonths: 2 },
        { planId: world.plans.notion, businessReason: 'Notion', termMonths: 2 },
      ]).expect(201);

      const resGOver = await postTicket(empG.account, [
        { planId: world.plans.slack, businessReason: '11th', termMonths: 2 },
      ]).expect(422);
      const expectedReset = await nextMonday();
      expect(h.detailsOf(resGOver)).toEqual({
        items: [{ position: 1, planId: world.plans.slack, reason: 'OPEN_LIMIT_REACHED', resetsOn: expectedReset }],
      });

      // Case H: sent 9 + 2 items -> #2 OPEN_LIMIT_REACHED with resetsOn.
      const empH = await h.staff(world.pDes, 'W4-SUB-H');
      for (let i = 0; i < 9; i += 1) {
        const single = await h.sent(empH, world.plans.slack, { termMonths: 1 });
        await withdrawSingle(single.id, empH.account).expect(200);
      }
      const resH = await postTicket(empH.account, [
        { planId: world.plans.miro, businessReason: 'Miro 10th', termMonths: 2 },
        { planId: world.plans.notion, businessReason: 'Notion 11th', termMonths: 2 },
      ]).expect(422);
      expect(h.detailsOf(resH)).toEqual({
        items: [{ position: 2, planId: world.plans.notion, reason: 'OPEN_LIMIT_REACHED', resetsOn: expectedReset }],
      });

      // Case I: existing open Miro request -> #1 HAS_OPEN_REQUEST with openRequestId.
      const empI = await h.staff(world.pDes, 'W4-SUB-I');
      const openMiro = await h.sent(empI, world.plans.miro, { termMonths: 2 });
      const resI = await postTicket(empI.account, [
        { planId: world.plans.miro, businessReason: 'Dup open', termMonths: 2 },
        { planId: world.plans.notion, businessReason: 'Notion', termMonths: 2 },
      ]).expect(422);
      expect(h.detailsOf(resI)).toEqual({
        items: [{ position: 1, planId: world.plans.miro, reason: 'HAS_OPEN_REQUEST', openRequestId: openMiro.id }],
      });
    } finally {
      await h.setParameter('REQUEST_OPEN_NEW_LIMIT', 20).expect(200);
    }
  });

  it('§7.2 J, K, K2, L: enforces ticket-level error precedence and headless waiting_controlled routing', async () => {
    // Case J: Super Admin -> 403 for 2 items, 422 TOO_MANY_ITEMS for 7 items (M-3, T-W4-17).
    const resJ2 = await postTicket(h.admin, [
      { planId: world.plans.figmaFull, businessReason: 'Admin 1', termMonths: 2 },
      { planId: world.plans.miro, businessReason: 'Admin 2', termMonths: 2 },
    ]).expect(403);
    expect(h.codeOf(resJ2)).toBe('ACCESS_REQUEST.SUPER_ADMIN_CANNOT_REQUEST');

    const resJ7 = await postTicket(
      h.admin,
      Array.from({ length: 7 }, () => ({ planId: world.plans.figmaFull, businessReason: 'Admin 7', termMonths: 2 })),
    ).expect(422);
    expect(h.codeOf(resJ7)).toBe('REQUEST_TICKET.TOO_MANY_ITEMS');

    // Cases K & K2: department without Cost Center beats item-level DEVICE_KEY refusal.
    const noCcDeptRaw = await createDepartment(h.ctx, h.admin, {
      code: 'P-NOCC',
      name: 'No Cost Center',
      itAdminEmployeeId: world.it1.employeeId,
    });
    const noCcDept: Department = { ...noCcDeptRaw, unitId: '' };
    const empNoCc = await h.staff(noCcDept, 'W4-NOCC-1');

    const resK = await postTicket(empNoCc.account, [
      { planId: world.plans.figmaFull, businessReason: 'Figma', termMonths: 2 },
      { planId: world.plans.miro, businessReason: 'Miro', termMonths: 2 },
    ]).expect(409);
    expect(h.codeOf(resK)).toBe('FINANCE.SETUP_INCOMPLETE');

    const resK2 = await postTicket(empNoCc.account, [
      { planId: world.plans.k4DeviceKey, businessReason: 'Device first' },
      { planId: world.plans.figmaFull, businessReason: 'Figma', termMonths: 2 },
    ]).expect(409);
    expect(h.codeOf(resK2)).toBe('FINANCE.SETUP_INCOMPLETE');
    expect(await countRequestsFor(empNoCc.employeeId)).toBe(0);

    // Case L: department with Cost Center and IT Admin but no department head -> 201 WAITING_CONTROLLED NO_DEPARTMENT_HEAD.
    const headlessDept = await h.departmentWithUnit('P-NOHEAD');
    await h.setItAdminInCharge(headlessDept, { employeeId: world.it1.employeeId, account: world.it1 });
    const empHeadless = await h.staff(headlessDept, 'W4-NOHEAD-1');

    const resL = await postTicket(empHeadless.account, [
      { planId: world.plans.figmaFull, businessReason: 'Wait 1', termMonths: 2 },
      { planId: world.plans.miro, businessReason: 'Wait 2', termMonths: 2 },
    ]).expect(201);
    const ticketL = h.dataOf<{ ticket: TicketWire }>(resL).ticket;
    expect(ticketL.items.map((item) => item.state)).toEqual(['WAITING_CONTROLLED', 'WAITING_CONTROLLED']);
    const { rows: stepsL } = await h.ctx.sql.query<{ state: string; waiting_reason: string | null }>(
      `SELECT s.state::text, s.waiting_reason
         FROM access_request_steps s
         JOIN access_requests ar ON ar.id = s.request_id
        WHERE ar.ticket_id = $1 AND s.kind = 'NEED'
        ORDER BY ar.ticket_position`,
      [ticketL.id],
    );
    expect(stepsL).toEqual([
      { state: 'WAITING', waiting_reason: 'NO_DEPARTMENT_HEAD' },
      { state: 'WAITING', waiting_reason: 'NO_DEPARTMENT_HEAD' },
    ]);
  });

  it('§11.3 #1 Barrier(2) x20 concurrency: same-requester parallel tickets keep GH-1/GH-2 invariants with zero 40P01', async () => {
    await h.enforceRequestLimits();
    await h.setParameter('REQUEST_OPEN_NEW_LIMIT', 3).expect(200);
    try {
      for (let round = 0; round < 20; round += 1) {
        const emp = await h.staff(world.pDes, `W4-C1-${round}`);
        const barrier = new Barrier(2);
        const first = (async () => {
          await barrier.wait();
          return postTicket(emp.account, [
            { planId: world.plans.figmaFull, businessReason: `Race A1 ${round}`, termMonths: 2 },
            { planId: world.plans.miro, businessReason: `Race A2 ${round}`, termMonths: 2 },
          ]);
        })();
        const second = (async () => {
          await barrier.wait();
          return postTicket(emp.account, [
            { planId: world.plans.miro, businessReason: `Race B1 ${round}`, termMonths: 2 },
            { planId: world.plans.notion, businessReason: `Race B2 ${round}`, termMonths: 2 },
          ]);
        })();

        const [resA, resB] = await Promise.all([first, second]);
        const statuses = [resA.status, resB.status].sort((a, b) => a - b);
        expect(statuses).toEqual([201, 422]);

        const [winner, loser, expectedPosition, winnerMiroItemIndex] =
          resA.status === 422 ? [resB, resA, 2, 0] : [resA, resB, 1, 1];
        const winnerMiroId = h.dataOf<{ ticket: TicketWire }>(winner).ticket.items[winnerMiroItemIndex].requestId;
        expect(h.codeOf(loser)).toBe('REQUEST_TICKET.ITEMS_REFUSED');
        expect(h.detailsOf(loser)).toEqual({
          items: [
            {
              position: expectedPosition,
              planId: world.plans.miro,
              reason: 'HAS_OPEN_REQUEST',
              openRequestId: winnerMiroId,
            },
          ],
        });
        expect(await countRequestsFor(emp.employeeId)).toBe(2);
      }

      // Separate GH-2 boundary race with disjoint plans and weeklyLimit = 3 (2 items vs 2 items).
      for (let round = 0; round < 20; round += 1) {
        const emp = await h.staff(world.pDes, `W4-C1L-${round}`);
        const barrier = new Barrier(2);
        const first = (async () => {
          await barrier.wait();
          return postTicket(emp.account, [
            { planId: world.plans.figmaFull, businessReason: `Lim A1 ${round}`, termMonths: 2 },
            { planId: world.plans.figmaDev, businessReason: `Lim A2 ${round}`, termMonths: 2 },
          ]);
        })();
        const second = (async () => {
          await barrier.wait();
          return postTicket(emp.account, [
            { planId: world.plans.miro, businessReason: `Lim B1 ${round}`, termMonths: 2 },
            { planId: world.plans.notion, businessReason: `Lim B2 ${round}`, termMonths: 2 },
          ]);
        })();

        const [resA, resB] = await Promise.all([first, second]);
        expect([resA.status, resB.status].sort((a, b) => a - b)).toEqual([201, 422]);
        const loser = resA.status === 422 ? resA : resB;
        expect(h.codeOf(loser)).toBe('REQUEST_TICKET.ITEMS_REFUSED');
        expect(
          (h.detailsOf(loser) as { items: Array<{ position: number; reason: string }> }).items.map((item) => [
            item.position,
            item.reason,
          ]),
        ).toEqual([[2, 'OPEN_LIMIT_REACHED']]);
        expect(await countRequestsFor(emp.employeeId)).toBe(2);
      }
    } finally {
      await h.setParameter('REQUEST_OPEN_NEW_LIMIT', 20).expect(200);
    }
  }, 180000);

  it('refuses a spending approver (C1) submitting a ticket with 422 REQUEST_PARTY.INELIGIBLE and writes 0 rows', async () => {
    const res = await postTicket(world.c1.account, [
      { planId: world.plans.figmaFull, businessReason: 'Approver ask', termMonths: 2 },
    ]).expect(422);

    expect(h.codeOf(res)).toBe('REQUEST_PARTY.INELIGIBLE');
    expect(h.detailsOf(res)).toEqual({
      reason: 'SPENDING_APPROVER',
      party: 'REQUESTER',
      employeeIds: [world.c1.employeeId],
    });
    expect(await countTicketsFor(world.c1.employeeId)).toBe(0);
    expect(await countRequestsFor(world.c1.employeeId)).toBe(0);
  });
});
