import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { AccessRequestRecord } from '../access-request/access-request.types';
import { SpendDecisionService, type SpendDecisionInput } from './spend-decision.service';
import { PolicyCrossCheckUnconfirmedError } from '../policy-cross-check/policy-cross-check.errors';
import type { CrossCheckInput, CrossCheckResult } from '../policy-cross-check/policy-cross-check.types';

const enforce = { mode: 'ENFORCE' as const, confirmations: [] };
const skip = { mode: 'SKIP' as const, confirmations: [] };
const mismatch: CrossCheckResult = {
  requestId: 'request',
  lineEmployeeId: null,
  questionCode: '1.7-08',
  answer: 'YES',
  systemResult: 'FAIL',
  factCode: 'SAME_GROUP_HELD',
  heldPlanName: 'Editor Pro',
  groupName: 'Design',
};
const crossAnswers = [
  { itemCode: '1.7-08', answer: 'YES' as const, check: 'PERSON' as const, crossCheck: 'SAME_GROUP_HELD' as const },
];

const actor: AuthenticatedPrincipal = {
  employeeId: 'approver',
  subject: 'account',
  appUserId: 'account',
  sessionId: 'session',
  directRoles: ['SPENDING_APPROVER'],
  roles: ['SPENDING_APPROVER'],
};
const input: SpendDecisionInput = { decision: 'APPROVE', checklist: { policyVersionId: 'policy', answers: [] } };
const tx = {} as DbTx;
const request = {
  id: 'request',
  organizationId: 'org',
  type: 'PERSONAL_GRANT',
  state: 'AWAITING_SPEND_DECISION',
  requesterEmployeeId: 'staff',
  beneficiaryEmployeeIds: ['staff'],
  routing: { mode: 'VIA_HEAD' },
} as unknown as AccessRequestRecord;

function build(record: AccessRequestRecord = request) {
  const runner = { run: (work: (client: DbTx) => unknown) => work(tx) };
  const requests = { findById: jest.fn().mockResolvedValue(record), lockById: jest.fn().mockResolvedValue(record) };
  const steps = {
    findOpen: jest.fn().mockResolvedValue({ id: 'step', assigneeEmployeeId: actor.employeeId, state: 'PENDING' }),
  };
  const checks = {
    run: jest.fn().mockResolvedValue({
      status: 'CHECKED',
      check: { id: 'check', outcome: 'WITHIN_BASE', blockReasons: [], overByMinor: null },
    }),
  };
  const confirmations = { ofStep: jest.fn().mockResolvedValue(null) };
  const effects = {
    sendBack: jest.fn(),
    returnByApprover: jest.fn().mockResolvedValue({ requestState: 'AWAITING_SPEND_SUBMISSION' }),
  };
  const decided = { status: 'DECIDED', decision: 'APPROVED', requestState: 'AWAITING_EXECUTION' };
  const recorder = {
    record: jest.fn().mockResolvedValue(decided),
    crossCheck: jest.fn<Promise<CrossCheckResult[]>, [DbTx, CrossCheckInput]>().mockResolvedValue([]),
  };
  const checklists = {
    judge: jest.fn().mockResolvedValue({ verdict: { version: 1, answers: [] }, reason: null }),
    record: jest.fn(),
  };
  const service = new SpendDecisionService(
    runner as never,
    requests as never,
    steps as never,
    checks as never,
    confirmations as never,
    effects as never,
    recorder as never,
    checklists as never,
  );
  return { service, requests, steps, checks, effects, recorder, checklists, decided };
}

describe('SpendDecisionService single spend decision', () => {
  it('returns DECIDED and records the checklist after rechecking a covered request', async () => {
    const f = build();
    await expect(f.service.decide(actor, request.id, input, undefined, enforce)).resolves.toEqual(f.decided);
    expect(f.checks.run).toHaveBeenCalledWith(tx, request, 'SPEND_DECISION', actor, expect.any(Date));
    expect(f.recorder.record).toHaveBeenCalledWith(
      tx,
      actor,
      expect.objectContaining({ request }),
      expect.objectContaining({ checkId: 'check', decision: 'APPROVED' }),
    );
    expect(f.checklists.record).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['VIA_HEAD', 'HEAD'],
    ['ONE_STEP', 'REQUESTER'],
  ] as const)('bounces a blocked %s request to %s without recording a decision', async (mode, to) => {
    const record = { ...request, routing: { ...request.routing, mode } } as unknown as AccessRequestRecord;
    const f = build(record);
    f.checks.run.mockResolvedValue({
      status: 'CHECKED',
      check: { id: 'check', outcome: 'BLOCKED', blockReasons: ['OVER_RESERVE'], overByMinor: 12n },
    });
    await expect(f.service.decide(actor, request.id, input, undefined, enforce)).resolves.toMatchObject({
      status: 'BOUNCED',
      to,
      reasons: ['OVER_RESERVE'],
      overBy: '12',
    });
    expect(f.effects.sendBack).toHaveBeenCalledTimes(1);
    expect(f.recorder.record).not.toHaveBeenCalled();
    expect(f.checklists.record).not.toHaveBeenCalled();
  });

  it('returns NO_SPEND_STEP before locking or judging when no spend step is open', async () => {
    const f = build();
    f.steps.findOpen.mockResolvedValue(null);
    await expect(f.service.decide(actor, request.id, input, undefined, enforce)).rejects.toMatchObject({
      reason: 'NO_SPEND_STEP',
    });
    expect(f.requests.lockById).not.toHaveBeenCalled();
    expect(f.checklists.judge).not.toHaveBeenCalled();
  });
});

describe('SpendDecisionService cross-check confirmation', () => {
  it('refuses an unconfirmed mismatch before budget checks, decisions or checklist writes', async () => {
    const f = build();
    f.recorder.crossCheck.mockRejectedValue(new PolicyCrossCheckUnconfirmedError([mismatch]));
    await expect(f.service.decide(actor, request.id, input, undefined, enforce)).rejects.toMatchObject({
      name: 'PolicyCrossCheckUnconfirmedError',
    });
    expect(f.checks.run).not.toHaveBeenCalled();
    expect(f.recorder.record).not.toHaveBeenCalled();
    expect(f.checklists.record).not.toHaveBeenCalled();
    expect(f.effects.sendBack).not.toHaveBeenCalled();
  });
  it('passes confirmed evidence to the recorder and keeps FAIL with its note in the checklist', async () => {
    const f = build();
    const analysisId = '019a0000-0000-7000-8000-000000000009';
    const confirmations = [{ requestId: request.id, questionCode: '1.7-08', note: 'Both needed' }];
    f.recorder.crossCheck.mockResolvedValue([mismatch]);
    await f.service.decide(actor, request.id, { ...input, analysisId }, undefined, { mode: 'ENFORCE', confirmations });
    expect(f.recorder.record).toHaveBeenCalledWith(
      tx,
      actor,
      expect.anything(),
      expect.objectContaining({ analysisId, crossCheck: { results: [mismatch], confirmations } }),
    );
    expect(f.checklists.record).toHaveBeenCalledWith(tx, expect.objectContaining({ decision: 'APPROVE' }), [
      {
        subjectId: request.id,
        lineEmployeeId: null,
        questionCode: '1.7-08',
        systemResult: 'FAIL',
        confirmedNote: 'Both needed',
      },
    ]);
  });
  it('does not persist cross-check metadata or call the recorder when the budget recheck bounces', async () => {
    const f = build();
    f.recorder.crossCheck.mockResolvedValue([mismatch]);
    f.checks.run.mockResolvedValue({
      status: 'CHECKED',
      check: { id: 'check', outcome: 'BLOCKED', blockReasons: ['OVER_RESERVE'], overByMinor: 12n },
    });
    await expect(
      f.service.decide(actor, request.id, input, undefined, {
        mode: 'ENFORCE',
        confirmations: [{ requestId: request.id, questionCode: '1.7-08' }],
      }),
    ).resolves.toMatchObject({ status: 'BOUNCED' });
    expect(f.recorder.crossCheck).toHaveBeenCalledTimes(1);
    expect(f.recorder.record).not.toHaveBeenCalled();
    expect(f.checklists.record).not.toHaveBeenCalled();
  });
  it.each(['RETURN', 'REJECT'] as const)(
    '%s skips holdings but forwards analysisId to its existing audit writer',
    async (decision) => {
      const f = build();
      const analysisId = '019a0000-0000-7000-8000-000000000009';
      await f.service.decide(
        actor,
        request.id,
        { ...input, decision, reason: 'Please clarify', analysisId },
        undefined,
        skip,
      );
      expect(f.recorder.crossCheck).not.toHaveBeenCalled();
      if (decision === 'RETURN')
        expect(f.effects.returnByApprover).toHaveBeenCalledWith(
          tx,
          actor,
          request,
          expect.anything(),
          expect.objectContaining({ analysisId }),
        );
      else
        expect(f.recorder.record).toHaveBeenCalledWith(
          tx,
          actor,
          expect.anything(),
          expect.objectContaining({ analysisId }),
        );
    },
  );
  it('collects only authorized non-group subjects in a read-only preflight', async () => {
    const f = build();
    f.requests.findById.mockImplementation((id: string) => Promise.resolve({ ...request, id }));
    f.steps.findOpen.mockImplementation((id: string) =>
      Promise.resolve({
        id: `step-${id}`,
        state: 'PENDING',
        assigneeEmployeeId: id === 'blocked' ? 'other' : actor.employeeId,
      }),
    );
    f.recorder.crossCheck.mockRejectedValue(new PolicyCrossCheckUnconfirmedError([mismatch]));
    const result = await f.service.preflight(tx, actor, {
      requestIds: ['blocked', request.id],
      eligibleRequestIds: new Set(['blocked', request.id]),
      answers: crossAnswers,
      confirmations: [],
    });
    expect(result.errors.get('blocked')).toMatchObject({ reason: 'NOT_THE_ASSIGNEE' });
    expect(result.mismatches).toEqual([mismatch]);
    expect(f.recorder.crossCheck).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({ items: [{ requestId: request.id }], mode: 'COLLECT' }),
    );
    expect(f.requests.lockById).not.toHaveBeenCalled();
    expect(f.recorder.record).not.toHaveBeenCalled();
  });
});
