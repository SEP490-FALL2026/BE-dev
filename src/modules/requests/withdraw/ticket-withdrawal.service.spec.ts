import { TransientDatabaseError } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import {
  AccessRequestNotFoundError,
  AccessRequestWithdrawalRefusedError,
} from '../access-request/access-request.errors';
import type { AccessRequestRecord } from '../access-request/access-request.types';
import { RequestTicketNotFoundError, RequestTicketNotRequesterError } from '../request-ticket/request-ticket.errors';
import { TicketWithdrawalService } from './ticket-withdrawal.service';

const TICKET_ID = '00000000-0000-4000-8000-000000000100';
const REQ_1 = '00000000-0000-4000-8000-000000000001';
const REQ_2 = '00000000-0000-4000-8000-000000000002';
const REQ_3 = '00000000-0000-4000-8000-000000000003';
const REQUESTER_ID = 'emp-requester';
const HEAD_ID = 'emp-head';
const OUTSIDER_ID = 'emp-outsider';

const actorOf = (employeeId: string, roles: string[] = ['EMPLOYEE']): AuthenticatedPrincipal => ({
  subject: `sub-${employeeId}`,
  appUserId: `user-${employeeId}`,
  sessionId: 'sess-1',
  employeeId,
  directRoles: roles,
  roles,
});

const recordOf = (id: string, over: Partial<AccessRequestRecord> = {}): AccessRequestRecord =>
  ({
    id,
    organizationId: 'org-1',
    type: 'GRANT',
    branch: 'PAID_IN_CATALOG',
    state: 'PENDING',
    planId: 'plan-1',
    requesterEmployeeId: REQUESTER_ID,
    beneficiaryEmployeeIds: [REQUESTER_ID],
    departmentId: 'dept-1',
    costCenterId: 'cc-1',
    businessReason: 'Work',
    termMonths: 6,
    needStep: {
      id: `step-${id}`,
      state: 'PENDING',
      assigneeEmployeeId: HEAD_ID,
      routingRow: 1,
      waitingReason: null,
      samePersonAsSpend: false,
      slaWorkingDays: 3,
      createdAt: new Date('2026-06-01T00:00:00.000Z'),
      assignedAt: new Date('2026-06-01T00:00:00.000Z'),
      decidedAt: null,
    },
    needSteps: [
      {
        id: `step-${id}`,
        state: 'PENDING',
        assigneeEmployeeId: HEAD_ID,
        routingRow: 1,
        waitingReason: null,
        samePersonAsSpend: false,
        slaWorkingDays: 3,
        createdAt: new Date('2026-06-01T00:00:00.000Z'),
        assignedAt: new Date('2026-06-01T00:00:00.000Z'),
        decidedAt: null,
        decision: null,
      },
    ],
    needDecision: null,
    withdrawal: null,
    cancellation: null,
    serviceAccount: null,
    renewal: null,
    lines: [],
    ticket: { id: TICKET_ID, position: 1, itemCount: 1 },
    ...over,
  }) as unknown as AccessRequestRecord;

function buildService(options: {
  ticketRequesterId?: string;
  items?: { requestId: string; position: number }[];
  records?: AccessRequestRecord[];
  visibleIds?: Set<string>;
  visibleError?: Error;
  withdrawTicketItem?: jest.Mock;
}) {
  const readAccess = {
    visibleTicket: options.visibleError
      ? jest.fn().mockRejectedValue(options.visibleError)
      : jest.fn().mockResolvedValue({
          ticket: { id: TICKET_ID, requesterEmployeeId: options.ticketRequesterId ?? REQUESTER_ID },
          items: options.items ?? [],
          records: options.records ?? (options.items ?? []).map((item) => recordOf(item.requestId)),
          visibleIds: options.visibleIds ?? new Set((options.items ?? []).map((i) => i.requestId)),
        }),
  };
  const withdrawals = {
    withdrawTicketItem: options.withdrawTicketItem ?? jest.fn().mockResolvedValue('WITHDRAWN'),
  };
  const service = new TicketWithdrawalService(readAccess as never, withdrawals as never);
  return { service, readAccess, withdrawals };
}

describe('TicketWithdrawalService', () => {
  it('throws RequestTicketNotFoundError when ticket has no items or caller cannot view any item', async () => {
    const { service, withdrawals } = buildService({ visibleError: new RequestTicketNotFoundError() });
    await expect(service.withdraw(actorOf(OUTSIDER_ID), TICKET_ID, {})).rejects.toThrow(RequestTicketNotFoundError);
    expect(withdrawals.withdrawTicketItem).not.toHaveBeenCalled();
  });

  it('checks requester against request_tickets.requesterEmployeeId rather than records[0]', async () => {
    const { service, withdrawals } = buildService({
      ticketRequesterId: REQUESTER_ID,
      items: [{ requestId: REQ_1, position: 1 }],
      records: [recordOf(REQ_1, { requesterEmployeeId: HEAD_ID })],
    });

    await expect(service.withdraw(actorOf(HEAD_ID, ['MANAGER']), TICKET_ID, {})).rejects.toThrow(
      RequestTicketNotRequesterError,
    );
    expect(withdrawals.withdrawTicketItem).not.toHaveBeenCalled();
  });

  it('throws RequestTicketNotRequesterError (403) when spending approver (C1) can view an item', async () => {
    const { service, withdrawals } = buildService({
      items: [{ requestId: REQ_1, position: 1 }],
      records: [recordOf(REQ_1, { state: 'AWAITING_SPEND_DECISION' })],
    });

    await expect(service.withdraw(actorOf('emp-c1', ['SPENDING_APPROVER']), TICKET_ID, {})).rejects.toThrow(
      RequestTicketNotRequesterError,
    );
    expect(withdrawals.withdrawTicketItem).not.toHaveBeenCalled();
  });

  it('withdraws items in the order returned by visibleTicket', async () => {
    const withdrawTicketItem = jest.fn().mockResolvedValue('WITHDRAWN');
    const { service } = buildService({
      items: [
        { requestId: REQ_2, position: 1 },
        { requestId: REQ_1, position: 2 },
        { requestId: REQ_3, position: 3 },
      ],
      withdrawTicketItem,
    });
    const actor = actorOf(REQUESTER_ID);

    const results = await service.withdraw(actor, TICKET_ID, { reason: 'No longer needed' });

    expect(withdrawTicketItem).toHaveBeenNthCalledWith(1, actor, REQ_2, { reason: 'No longer needed' });
    expect(withdrawTicketItem).toHaveBeenNthCalledWith(2, actor, REQ_1, { reason: 'No longer needed' });
    expect(withdrawTicketItem).toHaveBeenNthCalledWith(3, actor, REQ_3, { reason: 'No longer needed' });
    expect(results).toEqual([
      { requestId: REQ_2, outcome: 'WITHDRAWN', reason: null },
      { requestId: REQ_1, outcome: 'WITHDRAWN', reason: null },
      { requestId: REQ_3, outcome: 'WITHDRAWN', reason: null },
    ]);
  });

  it('maps ALREADY_WITHDRAWN from withdrawTicketItem inside tx to WITHDRAWN ALREADY_WITHDRAWN on retry', async () => {
    const withdrawTicketItem = jest.fn().mockResolvedValueOnce('ALREADY_WITHDRAWN').mockResolvedValueOnce('WITHDRAWN');
    const { service } = buildService({
      items: [
        { requestId: REQ_1, position: 1 },
        { requestId: REQ_2, position: 2 },
      ],
      records: [recordOf(REQ_1), recordOf(REQ_2)],
      withdrawTicketItem,
    });

    const results = await service.withdraw(actorOf(REQUESTER_ID), TICKET_ID, {});

    expect(withdrawTicketItem).toHaveBeenCalledTimes(2);
    expect(results).toEqual([
      { requestId: REQ_1, outcome: 'WITHDRAWN', reason: 'ALREADY_WITHDRAWN' },
      { requestId: REQ_2, outcome: 'WITHDRAWN', reason: null },
    ]);
  });

  it.each([
    ['WITHDRAWAL_AFTER_DECISION', 'WITHDRAWAL_AFTER_DECISION'],
    ['ALREADY_ENDED', 'ALREADY_ENDED'],
    ['WITHDRAWAL_PENDING', 'WITHDRAWAL_PENDING'],
    ['GRANT_RUNNING', 'GRANT_RUNNING'],
    ['GRANT_COMPLETED', 'GRANT_COMPLETED'],
    ['REASON_REQUIRED', 'WITHDRAWAL_AFTER_DECISION'],
    ['NOT_REQUESTER', 'NOT_IN_TICKET'],
  ] as const)('maps AccessRequestWithdrawalRefusedError(%s) to SKIPPED %s', async (refusal, expectedReason) => {
    const withdrawTicketItem = jest
      .fn()
      .mockRejectedValueOnce(new AccessRequestWithdrawalRefusedError(refusal))
      .mockResolvedValueOnce('WITHDRAWN');
    const { service } = buildService({
      items: [
        { requestId: REQ_1, position: 1 },
        { requestId: REQ_2, position: 2 },
      ],
      records: [recordOf(REQ_1), recordOf(REQ_2)],
      withdrawTicketItem,
    });

    const results = await service.withdraw(actorOf(REQUESTER_ID), TICKET_ID, {});

    expect(results).toEqual([
      { requestId: REQ_1, outcome: 'SKIPPED', reason: expectedReason },
      { requestId: REQ_2, outcome: 'WITHDRAWN', reason: null },
    ]);
  });

  it('maps TransientDatabaseError to RETRYABLE TRANSIENT_FAILURE and continues remaining items', async () => {
    const withdrawTicketItem = jest
      .fn()
      .mockRejectedValueOnce(new TransientDatabaseError('40P01', new Error('deadlock')))
      .mockResolvedValueOnce('WITHDRAWN');
    const { service } = buildService({
      items: [
        { requestId: REQ_1, position: 1 },
        { requestId: REQ_2, position: 2 },
      ],
      records: [recordOf(REQ_1), recordOf(REQ_2)],
      withdrawTicketItem,
    });

    const results = await service.withdraw(actorOf(REQUESTER_ID), TICKET_ID, {});

    expect(results).toEqual([
      { requestId: REQ_1, outcome: 'RETRYABLE', reason: 'TRANSIENT_FAILURE' },
      { requestId: REQ_2, outcome: 'WITHDRAWN', reason: null },
    ]);
  });

  it('maps AccessRequestNotFoundError during withdrawal to SKIPPED NOT_IN_TICKET', async () => {
    const withdrawTicketItem = jest.fn().mockRejectedValueOnce(new AccessRequestNotFoundError());
    const { service } = buildService({ items: [{ requestId: REQ_1, position: 1 }], withdrawTicketItem });
    const results = await service.withdraw(actorOf(REQUESTER_ID), TICKET_ID, {});
    expect(results).toEqual([{ requestId: REQ_1, outcome: 'SKIPPED', reason: 'NOT_IN_TICKET' }]);
  });

  it('skips invisible members via ticketSelection with NOT_IN_TICKET without calling withdrawTicketItem', async () => {
    const withdrawTicketItem = jest.fn().mockResolvedValue('WITHDRAWN');
    const { service } = buildService({
      items: [
        { requestId: REQ_2, position: 2 },
        { requestId: REQ_1, position: 1 },
      ],
      visibleIds: new Set([REQ_1]),
      withdrawTicketItem,
    });

    const results = await service.withdraw(actorOf(REQUESTER_ID), TICKET_ID, {});

    expect(withdrawTicketItem).toHaveBeenCalledTimes(1);
    expect(withdrawTicketItem).toHaveBeenCalledWith(actorOf(REQUESTER_ID), REQ_1, {});
    expect(results).toEqual([
      { requestId: REQ_1, outcome: 'WITHDRAWN', reason: null },
      { requestId: REQ_2, outcome: 'SKIPPED', reason: 'NOT_IN_TICKET' },
    ]);
  });

  it('skips missing-record members via ticketSelection with NOT_IN_TICKET without calling withdrawTicketItem', async () => {
    const withdrawTicketItem = jest.fn().mockResolvedValue('WITHDRAWN');
    const { service } = buildService({
      items: [
        { requestId: REQ_1, position: 1 },
        { requestId: REQ_2, position: 2 },
      ],
      records: [recordOf(REQ_1)],
      visibleIds: new Set([REQ_1, REQ_2]),
      withdrawTicketItem,
    });

    const results = await service.withdraw(actorOf(REQUESTER_ID), TICKET_ID, {});

    expect(withdrawTicketItem).toHaveBeenCalledTimes(1);
    expect(withdrawTicketItem).toHaveBeenCalledWith(actorOf(REQUESTER_ID), REQ_1, {});
    expect(results).toEqual([
      { requestId: REQ_1, outcome: 'WITHDRAWN', reason: null },
      { requestId: REQ_2, outcome: 'SKIPPED', reason: 'NOT_IN_TICKET' },
    ]);
  });

  it('rethrows unexpected non-transient errors', async () => {
    const withdrawTicketItem = jest.fn().mockRejectedValueOnce(new Error('unexpected failure'));
    const { service } = buildService({ items: [{ requestId: REQ_1, position: 1 }], withdrawTicketItem });
    await expect(service.withdraw(actorOf(REQUESTER_ID), TICKET_ID, {})).rejects.toThrow('unexpected failure');
  });
});
