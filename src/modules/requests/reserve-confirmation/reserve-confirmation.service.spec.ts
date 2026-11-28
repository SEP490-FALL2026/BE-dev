import type { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { AuditApi } from '../../audit/public/audit.api';
import { AccessRequestReplyNoteRequiredError } from '../access-request/access-request.errors';
import type { AccessRequestRepo } from '../access-request/access-request.repo';
import type { AccessRequestRecord } from '../access-request/access-request.types';
import type { ReturnFacts, ReturnStepFact } from '../request-reply/request-reply.types';
import type { BudgetCheckRepo } from '../spend/budget-check.repo';
import { SpendReserveRefusedError } from '../spend/spend.errors';
import type { SpendRoutingService } from '../spend/spend-routing.service';
import type { ReserveConfirmationChecklist } from './reserve-confirmation-checklist.service';
import type { ReserveConfirmationRepo } from './reserve-confirmation.repo';
import { ReserveConfirmationService } from './reserve-confirmation.service';

const DEP_ID = '00000000-0000-4000-8000-0000000000d1';
const HEAD_ID = '00000000-0000-4000-8000-0000000000h1';
const REQ_ID = '00000000-0000-4000-8000-0000000000r1';
const RET_STEP_ID = '00000000-0000-4000-8000-0000000000s1';
const CHECKLIST = { policyVersionId: 'ver-1', answers: [{ itemCode: '1.6-03', answer: 'YES' as const }] };

const headActor: AuthenticatedPrincipal = {
  subject: HEAD_ID,
  appUserId: HEAD_ID,
  sessionId: 'sess-1',
  employeeId: HEAD_ID,
  directRoles: ['MANAGER'],
  roles: ['MANAGER'],
};

const queuedRequest = (): AccessRequestRecord =>
  ({
    id: REQ_ID,
    organizationId: 'org-1',
    departmentId: DEP_ID,
    requesterEmployeeId: 'emp-1',
    beneficiaryEmployeeIds: ['emp-1'],
    state: 'AWAITING_SPEND_SUBMISSION',
  }) as unknown as AccessRequestRecord;

const closedSpendReturnStep = (id: string, sequence = 2): ReturnStepFact => {
  const closedAt = new Date('2026-06-01T10:00:00.000Z');
  return {
    id,
    kind: 'SPEND_APPROVAL',
    sequence,
    state: 'CLOSED',
    createdAt: new Date(closedAt.getTime() - 60_000),
    decidedAt: closedAt,
    approvalRecord: { decision: 'RETURNED', decidedAt: closedAt },
    spendDecision: null,
  };
};

function buildService(facts: ReturnFacts) {
  const tx = {};
  const runner = { run: jest.fn((fn: (t: unknown) => Promise<unknown>) => fn(tx)) };
  const requests = { lockById: jest.fn().mockResolvedValue(queuedRequest()) };
  const checks = { latest: jest.fn().mockResolvedValue({ id: 'chk-1', outcome: 'USES_RESERVE' }) };
  const replies = { returnFactsOf: jest.fn().mockResolvedValue(new Map([[REQ_ID, facts]])) };
  const routing = {
    route: jest.fn().mockResolvedValue({
      status: 'ROUTED',
      outcome: 'WITHIN_BASE',
      check: { id: 'chk-2', blockReasons: [], overBaseByMinor: null },
    }),
  };
  const checklist = {
    headedDepartmentId: jest.fn().mockResolvedValue(DEP_ID),
    judge: jest.fn().mockResolvedValue({ versionId: 'ver-1' }),
    record: jest.fn(),
  };

  const service = new ReserveConfirmationService(
    runner as unknown as TransactionRunner,
    requests as unknown as AccessRequestRepo,
    checks as unknown as BudgetCheckRepo,
    replies as never,
    {} as unknown as ReserveConfirmationRepo,
    routing as unknown as SpendRoutingService,
    {} as unknown as AuditApi,
    checklist as unknown as ReserveConfirmationChecklist,
  );

  return { service, checklist, routing };
}

describe('ReserveConfirmationService (§7.10 pending return guard)', () => {
  it('rejects with AccessRequestReplyNoteRequiredError before checklist or routing when a spend return awaits a reply', async () => {
    const { service, checklist, routing } = buildService({
      steps: [closedSpendReturnStep(RET_STEP_ID)],
      repliedStepIds: new Set(),
    });

    await expect(
      service.confirm(headActor, REQ_ID, { reason: 'Confirming reserve', checklist: CHECKLIST }),
    ).rejects.toEqual(new AccessRequestReplyNoteRequiredError(RET_STEP_ID));

    expect(checklist.judge).not.toHaveBeenCalled();
    expect(routing.route).not.toHaveBeenCalled();
  });

  it('rejects with SpendReserveRefusedError(RESERVE_NOT_PENDING) when an open SPEND_APPROVAL step exists', async () => {
    const { service, checklist } = buildService({
      steps: [
        {
          id: 'open-step',
          kind: 'SPEND_APPROVAL',
          sequence: 3,
          state: 'PENDING',
          createdAt: new Date('2026-06-01T11:00:00.000Z'),
          decidedAt: null,
          approvalRecord: null,
          spendDecision: null,
        },
      ],
      repliedStepIds: new Set(),
    });

    await expect(
      service.confirm(headActor, REQ_ID, { reason: 'Confirming reserve', checklist: CHECKLIST }),
    ).rejects.toEqual(new SpendReserveRefusedError('RESERVE_NOT_PENDING'));
    expect(checklist.judge).not.toHaveBeenCalled();
  });

  it('proceeds to checklist and routing once the spend return already has a reply', async () => {
    const { service, checklist, routing } = buildService({
      steps: [closedSpendReturnStep(RET_STEP_ID)],
      repliedStepIds: new Set([RET_STEP_ID]),
    });

    const result = await service.confirm(headActor, REQ_ID, { reason: 'Confirming reserve', checklist: CHECKLIST });

    expect(result).toEqual({
      requestId: REQ_ID,
      result: 'SPEND_STEP_OPENED',
      budgetOutcome: 'WITHIN_BASE',
      blockedReasons: [],
      confirmationKept: false,
    });
    expect(checklist.judge).toHaveBeenCalledTimes(1);
    expect(routing.route).toHaveBeenCalledTimes(1);
  });
});
