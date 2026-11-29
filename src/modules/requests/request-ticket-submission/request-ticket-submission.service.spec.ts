import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { AuditApi } from '../../audit/public/audit.api';
import { FinanceSetupIncompleteError } from '../../organization/public/organization.errors';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { CatalogApi } from '../../catalog/public/catalog.api';
import { AccessRequestSuperAdminCannotRequestError } from '../access-request/access-request.errors';
import type { AccessRequestService, ItemFacts, TicketPartyCheck } from '../request-intake/access-request.service';
import {
  RequestTicketItemsRefusedError,
  RequestTicketTooManyItemsError,
} from '../request-ticket/request-ticket.errors';
import type { RequestTicketRepo } from '../request-ticket/request-ticket.repo';
import type { RequestTicketPrecheckService } from './request-ticket-precheck.service';
import { RequestTicketSubmissionService } from './request-ticket-submission.service';

const EMP = '00000000-0000-4000-8000-0000000000e1';
const ORG = '00000000-0000-4000-8000-0000000000o1';
const DEP = '00000000-0000-4000-8000-0000000000d1';
const TICKET = '00000000-0000-4000-8000-0000000000t1';
const PLAN_1 = '00000000-0000-4000-8000-000000000001';
const PLAN_2 = '00000000-0000-4000-8000-000000000002';
const REQ_1 = '00000000-0000-4000-8000-000000000101';
const REQ_2 = '00000000-0000-4000-8000-000000000102';

const actor: AuthenticatedPrincipal = {
  subject: EMP,
  appUserId: EMP,
  sessionId: 'sess-1',
  employeeId: EMP,
  directRoles: ['EMPLOYEE'],
  roles: ['EMPLOYEE'],
};
const tx = {} as DbTx;
const now = new Date('2026-06-01T08:00:00.000Z');
const party: TicketPartyCheck = {
  organizationId: ORG,
  now,
  settings: { slaWorkingDays: 2 },
  mode: 'TICKET',
  facts: {
    today: '2026-06-01',
    unit: { departmentId: DEP, costCenter: { id: 'cc-1', code: 'CC-1', status: 'ACTIVE' } },
  },
};

const itemFacts = (planId: string): ItemFacts =>
  ({
    body: { planId, businessReason: 'Need for work', termMonths: 4 },
    assessed: { policy: { branch: 'PAID_IN_CATALOG' } },
  }) as unknown as ItemFacts;

function build() {
  const events: string[] = [];
  const submitSettings = jest.fn().mockResolvedValue({ request: { slaWorkingDays: 2 }, limit: { weeklyLimit: 10 } });
  const checkPartyWithin = jest.fn().mockResolvedValue(party);
  const writeWithin = jest.fn(
    (
      _tx: DbTx,
      _actor: AuthenticatedPrincipal,
      _party: TicketPartyCheck,
      _item: ItemFacts,
      ticket?: { position: number },
    ) => {
      events.push(`write:${ticket?.position}`);
      return Promise.resolve({ id: ticket?.position === 1 ? REQ_1 : REQ_2 });
    },
  );
  const routeWithin = jest.fn((_tx: DbTx, _actor: AuthenticatedPrincipal, requestId: string) => {
    events.push(`route:${requestId}`);
    return Promise.resolve();
  });
  const precheck = jest.fn().mockResolvedValue({
    refusals: [],
    accepted: [
      { position: 1, facts: itemFacts(PLAN_1) },
      { position: 2, facts: itemFacts(PLAN_2) },
    ],
  });
  const insert = jest.fn(() => {
    events.push('ticket:insert');
    return Promise.resolve({ id: TICKET });
  });
  const view = jest.fn().mockResolvedValue({
    id: TICKET,
    requesterEmployeeId: EMP,
    departmentId: DEP,
    submittedAt: now,
    items: [
      {
        position: 1,
        requestId: REQ_1,
        planId: PLAN_1,
        state: 'PENDING',
        termMonths: 4,
        routingMode: 'VIA_HEAD',
        latestReply: null,
      },
      {
        position: 2,
        requestId: REQ_2,
        planId: PLAN_2,
        state: 'PENDING',
        termMonths: 4,
        routingMode: 'VIA_HEAD',
        latestReply: null,
      },
    ],
  });
  const record = jest.fn(() => {
    events.push('audit:ticket');
    return Promise.resolve();
  });
  const runnerRun = jest.fn((work: (client: DbTx) => unknown) => work(tx));

  const service = new RequestTicketSubmissionService(
    { run: runnerRun } as never,
    { submitSettings, checkPartyWithin, writeWithin, routeWithin } as unknown as AccessRequestService,
    { precheck } as unknown as RequestTicketPrecheckService,
    { insert, view } as unknown as RequestTicketRepo,
    { record } as unknown as AuditApi,
    {
      getEmployees: jest.fn().mockResolvedValue([{ id: EMP, employeeCode: 'E-1', fullName: 'Employee 1' }]),
      getDepartmentBrief: jest.fn().mockResolvedValue({ id: DEP, code: 'P-DES', name: 'Design' }),
    } as unknown as OrganizationReadApi,
    {
      getPlanSummaries: jest.fn().mockResolvedValue([
        { planId: PLAN_1, planName: 'Figma Org' },
        { planId: PLAN_2, planName: 'Miro Business' },
      ]),
    } as unknown as CatalogApi,
  );

  return {
    service,
    events,
    submitSettings,
    checkPartyWithin,
    precheck,
    insert,
    writeWithin,
    routeWithin,
    view,
    record,
    runnerRun,
  };
}

describe('RequestTicketSubmissionService (C-SUBMIT)', () => {
  it.each([7, 20])('rejects %i items with REQUEST_TICKET.TOO_MANY_ITEMS before any DB work', async (count) => {
    const f = build();
    const items = Array.from({ length: count }, (_, idx) => ({
      planId: `00000000-0000-4000-8000-0000000000${String(idx + 1).padStart(2, '0')}`,
      businessReason: 'Need',
      termMonths: 4,
    }));

    await expect(f.service.submit(actor, { items })).rejects.toEqual(new RequestTicketTooManyItemsError(count));
    expect(f.submitSettings).not.toHaveBeenCalled();
    expect(f.runnerRun).not.toHaveBeenCalled();
  });

  // Review M-3, T-W4-17: 7+ items fail item-cap before requester role check.
  it('checks TOO_MANY_ITEMS before Super Admin', async () => {
    const f = build();
    const superAdmin: AuthenticatedPrincipal = { ...actor, roles: ['SUPER_ADMIN'] };
    const sevenItems = Array.from({ length: 7 }, () => ({ planId: PLAN_1, businessReason: 'Need' }));

    await expect(f.service.submit(superAdmin, { items: sevenItems })).rejects.toBeInstanceOf(
      RequestTicketTooManyItemsError,
    );
    await expect(
      f.service.submit(superAdmin, { items: [{ planId: PLAN_1, businessReason: 'Need' }] }),
    ).rejects.toBeInstanceOf(AccessRequestSuperAdminCannotRequestError);
    expect(f.checkPartyWithin).not.toHaveBeenCalled();
  });

  it('propagates party errors like FINANCE.SETUP_INCOMPLETE before running item precheck (cases K, K2)', async () => {
    const f = build();
    f.checkPartyWithin.mockRejectedValue(new FinanceSetupIncompleteError(DEP));

    await expect(
      f.service.submit(actor, { items: [{ planId: PLAN_1, businessReason: 'Need' }] }),
    ).rejects.toBeInstanceOf(FinanceSetupIncompleteError);
    expect(f.precheck).not.toHaveBeenCalled();
    expect(f.insert).not.toHaveBeenCalled();
  });

  it('throws RequestTicketItemsRefusedError and writes nothing when any item is refused', async () => {
    const f = build();
    const refusals = [{ position: 2, planId: PLAN_2, reason: 'NOT_PAID_IN_CATALOG' as const }];
    f.precheck.mockResolvedValue({ refusals, accepted: [] });

    await expect(
      f.service.submit(actor, {
        items: [
          { planId: PLAN_1, businessReason: 'Need' },
          { planId: PLAN_2, businessReason: 'Internal' },
        ],
      }),
    ).rejects.toEqual(new RequestTicketItemsRefusedError(refusals));
    expect(f.insert).not.toHaveBeenCalled();
    expect(f.writeWithin).not.toHaveBeenCalled();
  });

  it('inserts ticket + all items in phase 1, audits REQUEST_TICKET.SUBMITTED, then routes all items by position in phase 2', async () => {
    const f = build();
    const ticket = await f.service.submit(actor, {
      items: [
        { planId: PLAN_1, businessReason: 'Need 1', termMonths: 4 },
        { planId: PLAN_2, businessReason: 'Need 2', termMonths: 4 },
      ],
    });

    expect(f.events).toEqual([
      'ticket:insert',
      'write:1',
      'write:2',
      'audit:ticket',
      `route:${REQ_1}`,
      `route:${REQ_2}`,
    ]);
    expect(f.record).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        action: 'REQUEST_TICKET.SUBMITTED',
        resourceType: 'REQUEST_TICKET',
        resourceId: TICKET,
        after: { requestIds: [REQ_1, REQ_2], planIds: [PLAN_1, PLAN_2] },
      }),
    );
    expect(ticket).toMatchObject({
      id: TICKET,
      status: 'IN_PROGRESS',
      items: [
        { position: 1, requestId: REQ_1, plan: { id: PLAN_1, name: 'Figma Org' } },
        { position: 2, requestId: REQ_2, plan: { id: PLAN_2, name: 'Miro Business' } },
      ],
    });
  });

  it('defensive orderByPosition: routes phase 2 in ascending position order even when precheck accepted array is out of order', async () => {
    const f = build();
    let remainingBudget = 3_000_000;
    const routedState = new Map<string, string>();
    f.precheck.mockResolvedValue({
      refusals: [],
      accepted: [
        { position: 2, facts: itemFacts(PLAN_2) },
        { position: 1, facts: itemFacts(PLAN_1) },
      ],
    });
    f.writeWithin.mockImplementation((_tx, _actor, _party, _item, ticket) => {
      const id = ticket?.position === 1 ? REQ_1 : REQ_2;
      f.events.push(`write:${ticket?.position}`);
      return Promise.resolve({ id });
    });
    f.routeWithin.mockImplementation((_tx, _actor, requestId) => {
      f.events.push(`route:${requestId}`);
      const cost = requestId === REQ_1 ? 1_500_000 : 2_000_000;
      if (cost <= remainingBudget) {
        remainingBudget -= cost;
        routedState.set(requestId, 'AWAITING_SPEND_DECISION');
      } else {
        routedState.set(requestId, 'AWAITING_REQUESTER_REVISION');
      }
      return Promise.resolve();
    });

    await f.service.submit(actor, {
      items: [
        { planId: PLAN_1, businessReason: 'Notion 1.5M', termMonths: 5 },
        { planId: PLAN_2, businessReason: 'Miro 2M', termMonths: 4 },
      ],
    });

    expect(routedState.get(REQ_1)).toBe('AWAITING_SPEND_DECISION');
    expect(routedState.get(REQ_2)).toBe('AWAITING_REQUESTER_REVISION');
    expect(f.events.slice(-2)).toEqual([`route:${REQ_1}`, `route:${REQ_2}`]);
  });

  it('§7.3 B: routes phase 2 by ascending ticket position even when planId sorts in reverse (kills planId-order mutation)', async () => {
    const f = build();
    let remainingBudget = 3_000_000;
    const routedState = new Map<string, string>();
    f.precheck.mockResolvedValue({
      refusals: [],
      accepted: [
        { position: 1, facts: itemFacts(PLAN_2) },
        { position: 2, facts: itemFacts(PLAN_1) },
      ],
    });
    f.routeWithin.mockImplementation((_tx, _actor, requestId) => {
      f.events.push(`route:${requestId}`);
      const cost = requestId === REQ_1 ? 1_500_000 : 2_000_000;
      if (cost <= remainingBudget) {
        remainingBudget -= cost;
        routedState.set(requestId, 'AWAITING_SPEND_DECISION');
      } else {
        routedState.set(requestId, 'AWAITING_REQUESTER_REVISION');
      }
      return Promise.resolve();
    });

    await f.service.submit(actor, {
      items: [
        { planId: PLAN_2, businessReason: 'Notion 1.5M first', termMonths: 5 },
        { planId: PLAN_1, businessReason: 'Miro 2M second', termMonths: 4 },
      ],
    });

    expect(routedState.get(REQ_1)).toBe('AWAITING_SPEND_DECISION');
    expect(routedState.get(REQ_2)).toBe('AWAITING_REQUESTER_REVISION');
    expect(f.events.slice(-2)).toEqual([`route:${REQ_1}`, `route:${REQ_2}`]);
  });
});
