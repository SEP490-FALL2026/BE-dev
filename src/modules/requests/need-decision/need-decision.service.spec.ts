import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { ChecklistVerdict } from '../../policies/public/policy-checklist.types';
import { AccessRequestGroupUsesLinesError, AccessRequestNotFoundError } from '../access-request/access-request.errors';
import type { AccessRequestRecord } from '../access-request/access-request.types';
import { NeedDecisionService } from './need-decision.service';
import type { AuditEventInput } from '../../audit/public/audit.types';
import { ApiException } from '../../../infrastructure/http/errors/api.exception';
import { PolicyCrossCheckUnconfirmedError } from '../policy-cross-check/policy-cross-check.errors';
import { toPolicyCrossCheckApiException } from '../policy-cross-check/policy-cross-check.http-errors';
import type { CrossCheckInput, CrossCheckResult } from '../policy-cross-check/policy-cross-check.types';

const enforce = { mode: 'ENFORCE' as const, confirmations: [] };
const skip = { mode: 'SKIP' as const, confirmations: [] };
const mismatch: CrossCheckResult = {
  requestId: 'request',
  lineEmployeeId: null,
  questionCode: '1.2-08',
  answer: 'YES',
  systemResult: 'FAIL',
  factCode: 'SAME_GROUP_HELD',
  heldPlanName: 'Editor Pro',
  groupName: 'Design',
};

const actor: AuthenticatedPrincipal = {
  employeeId: 'head',
  subject: 'account',
  appUserId: 'account',
  sessionId: 'session',
  directRoles: ['IT_ADMIN'],
  roles: ['IT_ADMIN'],
};
const input = { decision: 'APPROVE' as const, checklist: { policyVersionId: 'policy', answers: [] } };
const tx = {} as DbTx;
const request = {
  id: 'request',
  organizationId: 'org',
  departmentId: 'design',
  type: 'PERSONAL_GRANT',
  branch: 'INTERNAL_FREE',
  requesterEmployeeId: 'staff',
  beneficiaryEmployeeIds: ['staff'],
  needSteps: [],
  needStep: { id: 'step', state: 'PENDING', assigneeEmployeeId: 'head', routingRow: 1 },
} as unknown as AccessRequestRecord;

function build(record: AccessRequestRecord | null = request) {
  const runner = { run: (work: (client: DbTx) => unknown) => work(tx) };
  const repo = { lockById: jest.fn().mockResolvedValue(record), recordNeedDecision: jest.fn() };
  const audit = { record: jest.fn<Promise<void>, [DbTx, AuditEventInput]>().mockResolvedValue(undefined) };
  const verdict = { version: 1, answers: [] };
  const checklists = { judge: jest.fn().mockResolvedValue({ verdict, reason: null }), record: jest.fn() };
  const effects = { follow: jest.fn().mockResolvedValue(record) };
  const crossCheck = { check: jest.fn<Promise<CrossCheckResult[]>, [DbTx, CrossCheckInput]>().mockResolvedValue([]) };
  const service = new NeedDecisionService(
    runner as never,
    repo as never,
    audit as never,
    {} as never,
    effects as never,
    checklists as never,
    crossCheck as never,
  );
  return { service, repo, audit, checklists, effects, verdict, crossCheck };
}

describe('NeedDecisionService single need decision', () => {
  it('refuses a missing request and conceals a request the caller cannot see', async () => {
    await expect(build(null).service.decide(actor, request.id, input, undefined, enforce)).rejects.toBeInstanceOf(
      AccessRequestNotFoundError,
    );
    await expect(
      build().service.decide(
        { ...actor, employeeId: 'outsider', roles: ['EMPLOYEE'] },
        request.id,
        input,
        undefined,
        enforce,
      ),
    ).rejects.toBeInstanceOf(AccessRequestNotFoundError);
  });

  it('refuses a group before judging the checklist', async () => {
    const f = build({ ...request, type: 'GROUP_GRANT' });
    await expect(f.service.decide(actor, request.id, input, undefined, enforce)).rejects.toBeInstanceOf(
      AccessRequestGroupUsesLinesError,
    );
    expect(f.checklists.judge).not.toHaveBeenCalled();
  });

  it.each([
    ['OWN_REQUEST', { requesterEmployeeId: actor.employeeId }],
    ['NOT_THE_ASSIGNEE', { needStep: { ...request.needStep, assigneeEmployeeId: 'other' } }],
    ['STEP_NOT_PENDING', { needStep: { ...request.needStep, state: 'APPROVED' } }],
  ] as const)('refuses %s without judging or recording', async (reason, patch) => {
    const f = build({ ...request, ...patch });
    await expect(f.service.decide(actor, request.id, input, undefined, enforce)).rejects.toMatchObject({ reason });
    expect(f.checklists.judge).not.toHaveBeenCalled();
    expect(f.repo.recordNeedDecision).not.toHaveBeenCalled();
  });

  it('judges once, writes the decision and records the judged checklist for that request', async () => {
    const f = build();
    await expect(f.service.decide(actor, request.id, input, undefined, enforce)).resolves.toBe(request);
    expect(f.checklists.judge).toHaveBeenCalledTimes(1);
    expect(f.checklists.judge).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({ stepCode: '1.2', checklist: input.checklist }),
    );
    expect(f.repo.recordNeedDecision).toHaveBeenCalledTimes(1);
    expect(f.repo.recordNeedDecision.mock.calls[0]).toMatchObject([
      tx,
      { requestState: 'AWAITING_EXECUTION', record: { decision: 'APPROVED' } },
    ]);
    expect(f.checklists.record).toHaveBeenCalledTimes(1);
    expect(f.checklists.record).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        verdict: f.verdict,
        subjects: [{ kind: 'ACCESS_REQUEST', id: request.id }],
      }),
    );
    expect(f.checklists.judge.mock.invocationCallOrder[0]).toBeLessThan(
      f.repo.recordNeedDecision.mock.invocationCallOrder[0],
    );
    expect(f.repo.recordNeedDecision.mock.invocationCallOrder[0]).toBeLessThan(
      f.checklists.record.mock.invocationCallOrder[0],
    );
  });

  it('records the supplied checklist and reason without judging it again', async () => {
    const f = build();
    const verdict: ChecklistVerdict = {
      policyVersionId: 'batch-policy',
      versionNumber: 2,
      stepCode: '1.2',
      answers: [],
      hasNo: false,
      noItems: [],
    };
    const reason = 'No longer needed';

    await expect(
      f.service.decide(actor, request.id, { ...input, decision: 'REJECT' }, { verdict, reason }, skip),
    ).resolves.toBe(request);
    expect(f.checklists.judge).not.toHaveBeenCalled();
    expect(f.checklists.record).toHaveBeenCalledTimes(1);
    expect(f.checklists.record).toHaveBeenCalledWith(tx, expect.objectContaining({ verdict, decision: 'REJECT' }));
    expect(f.repo.recordNeedDecision.mock.calls[0]).toMatchObject([tx, { record: { decision: 'REJECTED', reason } }]);
  });
});

describe('NeedDecisionService cross-check confirmation', () => {
  it('returns the dedicated 422 before any decision, checklist, audit or effects are written', async () => {
    const f = build();
    f.crossCheck.check.mockRejectedValue(new PolicyCrossCheckUnconfirmedError([mismatch]));
    const error: unknown = await f.service
      .decide(actor, request.id, input, undefined, enforce)
      .catch((e: unknown) => e);
    const mapped = toPolicyCrossCheckApiException(error);
    expect(mapped).toBeInstanceOf(ApiException);
    if (!(mapped instanceof ApiException)) throw new Error('Expected API error');
    expect(mapped.getStatus()).toBe(422);
    expect(mapped.getResponse()).toMatchObject({
      code: 'POLICY.CROSS_CHECK_UNCONFIRMED',
      details: { mismatches: [expect.objectContaining({ questionCode: '1.2-08' })] },
    });
    expect(f.repo.recordNeedDecision).not.toHaveBeenCalled();
    expect(f.checklists.record).not.toHaveBeenCalled();
    expect(f.audit.record).not.toHaveBeenCalled();
    expect(f.effects.follow).not.toHaveBeenCalled();
  });

  it('records the confirmed result and exactly one override audit, correlated with analysisId', async () => {
    const f = build();
    const analysisId = '019a0000-0000-7000-8000-000000000009';
    f.crossCheck.check.mockResolvedValue([mismatch]);
    const confirmations = [{ requestId: request.id, questionCode: '1.2-08', note: 'Reviewed with beneficiary' }];
    await f.service.decide(actor, request.id, { ...input, analysisId }, undefined, { mode: 'ENFORCE', confirmations });
    expect(f.checklists.record).toHaveBeenCalledWith(tx, expect.objectContaining({ decision: 'APPROVE' }), [
      {
        subjectId: request.id,
        lineEmployeeId: null,
        questionCode: '1.2-08',
        systemResult: 'FAIL',
        confirmedNote: 'Reviewed with beneficiary',
      },
    ]);
    const overrides = f.audit.record.mock.calls
      .map(([, event]) => event)
      .filter((event) => event.action === 'ACCESS_REQUEST.CROSS_CHECK_OVERRIDDEN');
    expect(overrides).toHaveLength(1);
    expect(overrides[0]).toMatchObject({
      resourceType: 'ACCESS_REQUEST',
      resourceId: request.id,
      after: {
        stepCode: '1.2',
        questionCodes: ['1.2-08'],
        decision: 'APPROVE',
        notes: ['Reviewed with beneficiary'],
        analysisId,
      },
    });
    const approval = f.audit.record.mock.calls.find(([, event]) => event.action === 'ACCESS_REQUEST.NEED_APPROVED');
    expect(approval?.[0]).toBe(tx);
    expect(approval?.[1].after).toMatchObject({ analysisId });
  });

  it.each(['RETURN', 'REJECT'] as const)('%s does not check or create an override audit', async (decision) => {
    const f = build();
    await f.service.decide(actor, request.id, { ...input, decision, reason: 'Needs revision' }, undefined, skip);
    expect(f.crossCheck.check).not.toHaveBeenCalled();
    expect(f.audit.record.mock.calls.map(([, event]) => event.action)).not.toContain(
      'ACCESS_REQUEST.CROSS_CHECK_OVERRIDDEN',
    );
  });

  it('ignores a stale confirmation when the current read passes', async () => {
    const f = build();
    f.crossCheck.check.mockResolvedValue([{ ...mismatch, systemResult: 'PASS' }]);
    await f.service.decide(actor, request.id, input, undefined, {
      mode: 'ENFORCE',
      confirmations: [{ requestId: request.id, questionCode: '1.2-08', note: 'Old finding' }],
    });
    expect(f.checklists.record).toHaveBeenCalledWith(tx, expect.anything(), [
      expect.objectContaining({ systemResult: 'PASS', confirmedNote: null }),
    ]);
    expect(f.audit.record.mock.calls.map(([, event]) => event.action)).not.toContain(
      'ACCESS_REQUEST.CROSS_CHECK_OVERRIDDEN',
    );
  });

  it('does not emit an override or checklist if recording the decision fails', async () => {
    const f = build();
    f.crossCheck.check.mockResolvedValue([mismatch]);
    const failure = new Error('Decision write failed');
    f.repo.recordNeedDecision.mockRejectedValue(failure);
    await expect(
      f.service.decide(actor, request.id, input, undefined, {
        mode: 'ENFORCE',
        confirmations: [{ requestId: request.id, questionCode: '1.2-08' }],
      }),
    ).rejects.toBe(failure);
    expect(f.checklists.record).not.toHaveBeenCalled();
    expect(f.audit.record).not.toHaveBeenCalled();
  });
});
