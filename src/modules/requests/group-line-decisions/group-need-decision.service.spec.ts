import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { AuditEventInput } from '../../audit/public/audit.types';
import type { ChecklistVerdict } from '../../policies/public/policy-checklist.types';
import type { AccessRequestRecord } from '../access-request/access-request.types';
import { PolicyCrossCheckUnconfirmedError } from '../policy-cross-check/policy-cross-check.errors';
import type { CrossCheckInput, CrossCheckResult } from '../policy-cross-check/policy-cross-check.types';
import { GroupNeedDecisionService } from './group-need-decision.service';
import type { GroupNeedVerdictWriter } from './group-need-verdict-writer.service';

const tx = {} as DbTx;
const actor = {
  appUserId: 'user',
  subject: 'user',
  directRoles: [],
  employeeId: 'head',
  roles: ['MANAGER'],
  sessionId: 'session',
} as AuthenticatedPrincipal;
const request = {
  id: 'request',
  organizationId: 'org',
  departmentId: 'department',
  state: 'PENDING',
} as AccessRequestRecord;
const step = { id: 'step', routingRow: 9, assigneeEmployeeId: 'head' };
const lines = [
  { employeeId: 'a', decision: 'APPROVE' as const },
  { employeeId: 'b', decision: 'REJECT' as const, reason: 'Not needed' },
];
const verdict: ChecklistVerdict = {
  policyVersionId: 'policy',
  versionNumber: 1,
  stepCode: '1.2',
  hasNo: false,
  noItems: [],
  answers: [{ itemCode: '1.2-08', answer: 'YES', check: 'PERSON', crossCheck: 'SAME_GROUP_HELD' }],
};
const mismatch: CrossCheckResult = {
  requestId: request.id,
  lineEmployeeId: 'a',
  questionCode: '1.2-08',
  answer: 'YES',
  systemResult: 'FAIL',
  factCode: 'SAME_GROUP_HELD',
};
const input = {
  lines,
  checklist: { policyVersionId: 'policy', answers: [] },
  analysisId: 'analysis',
  confirmations: [
    { employeeId: 'a', questionCode: '1.2-08', note: 'Both needed' },
    { employeeId: 'b', questionCode: '1.2-08' },
  ],
};

function build() {
  const preconditions = { require: jest.fn().mockResolvedValue({ request, step, open: lines }) };
  const requests = {
    recordNeedDecision: jest.fn().mockResolvedValue(undefined),
    findById: jest.fn().mockResolvedValue(request),
  };
  const checklists = {
    judge: jest.fn().mockResolvedValue({ verdict, autoReason: null }),
    record: jest.fn().mockResolvedValue(undefined),
  };
  const writer = {
    write: jest
      .fn<ReturnType<GroupNeedVerdictWriter['write']>, Parameters<GroupNeedVerdictWriter['write']>>()
      .mockResolvedValue(undefined),
    crossCheck: jest.fn<Promise<CrossCheckResult[]>, [DbTx, CrossCheckInput]>().mockResolvedValue([mismatch]),
  };
  const audit = { record: jest.fn<Promise<void>, [DbTx, AuditEventInput]>().mockResolvedValue(undefined) };
  const service = new GroupNeedDecisionService(
    { run: (fn: (client: DbTx) => unknown) => fn(tx) } as never,
    preconditions as never,
    requests as never,
    { resolve: jest.fn().mockResolvedValue({ request }) } as never,
    {} as never,
    audit as never,
    writer as never,
    checklists as never,
  );
  return { preconditions, requests, checklists, writer, audit, service };
}

describe('group need cross-check transaction', () => {
  it('refuses an unconfirmed approved person before every decision, line or checklist write', async () => {
    const f = build();
    f.writer.crossCheck.mockRejectedValue(new PolicyCrossCheckUnconfirmedError([mismatch]));
    await expect(f.service.decide(actor, 'request', input)).rejects.toBeInstanceOf(PolicyCrossCheckUnconfirmedError);
    expect(f.requests.recordNeedDecision).not.toHaveBeenCalled();
    expect(f.checklists.record).not.toHaveBeenCalled();
    expect(f.writer.write).not.toHaveBeenCalled();
    expect(f.audit.record).not.toHaveBeenCalled();
  });
  it('checks only approved people and records confirmed metadata against the matching line', async () => {
    const f = build();
    await f.service.decide(actor, 'request', input);
    expect(f.writer.crossCheck).toHaveBeenCalledWith(tx, {
      stepCode: '1.2',
      decision: 'APPROVE',
      mode: 'ENFORCE',
      items: [{ requestId: 'request', lineEmployeeId: 'a' }],
      answers: verdict.answers,
      confirmations: [
        { requestId: 'request', lineEmployeeId: 'a', questionCode: '1.2-08', note: 'Both needed' },
        { requestId: 'request', lineEmployeeId: 'b', questionCode: '1.2-08' },
      ],
    });
    expect(f.checklists.record).toHaveBeenCalledWith(tx, expect.anything(), [
      {
        subjectId: 'request',
        lineEmployeeId: 'a',
        questionCode: '1.2-08',
        systemResult: 'FAIL',
        confirmedNote: 'Both needed',
      },
    ]);
    const written = f.writer.write.mock.calls[0][2];
    expect(written.analysisId).toBe('analysis');
    expect(written.crossCheck?.results).toEqual([mismatch]);
    expect(f.checklists.judge.mock.invocationCallOrder[0]).toBeLessThan(
      f.writer.crossCheck.mock.invocationCallOrder[0],
    );
    expect(f.writer.crossCheck.mock.invocationCallOrder[0]).toBeLessThan(
      f.requests.recordNeedDecision.mock.invocationCallOrder[0],
    );
  });
  it.each([undefined, 'analysis'])('keeps optional analysisId %s on the step audit', async (analysisId) => {
    const f = build();
    await f.service.decide(actor, 'request', { ...input, analysisId });
    const event = f.audit.record.mock.calls[0][1];
    expect(event.action).toBe('ACCESS_REQUEST.NEED_APPROVED');
    if (analysisId) expect(event.after).toMatchObject({ analysisId: 'analysis' });
    else expect(event.after).not.toHaveProperty('analysisId');
  });
  it.each(['RETURN', 'REJECT'] as const)(
    '%s never reads cross-check holdings and keeps correlation',
    async (decision) => {
      const f = build();
      await f.service.decide(actor, 'request', {
        ...input,
        lines: lines.map((line) => ({ employeeId: line.employeeId, decision, reason: 'Clarify' })),
      });
      expect(f.writer.crossCheck).not.toHaveBeenCalled();
      expect(f.audit.record.mock.calls[0][1].after).toMatchObject({ analysisId: 'analysis' });
      expect(f.audit.record.mock.calls[0][1].action).toBe(
        decision === 'RETURN' ? 'ACCESS_REQUEST.NEED_RETURNED' : 'ACCESS_REQUEST.NEED_REJECTED',
      );
    },
  );
  it('keeps existing preconditions before policy and holdings reads', async () => {
    const f = build();
    f.preconditions.require.mockRejectedValue(new Error('GROUP_REQUEST.LINES_MISMATCH'));
    await expect(f.service.decide(actor, 'request', input)).rejects.toThrow('GROUP_REQUEST.LINES_MISMATCH');
    expect(f.checklists.judge).not.toHaveBeenCalled();
    expect(f.writer.crossCheck).not.toHaveBeenCalled();
  });
  it('keeps policy errors and missing refusal reasons ahead of holdings', async () => {
    const f = build();
    f.checklists.judge.mockRejectedValueOnce(new Error('POLICY.CHECKLIST_HAS_NO'));
    await expect(f.service.decide(actor, 'request', input)).rejects.toThrow('POLICY.CHECKLIST_HAS_NO');
    await expect(
      f.service.decide(actor, 'request', { ...input, lines: [lines[0], { employeeId: 'b', decision: 'REJECT' }] }),
    ).rejects.toMatchObject({ name: 'PolicyDecisionReasonRequiredError' });
    expect(f.writer.crossCheck).not.toHaveBeenCalled();
  });
});
