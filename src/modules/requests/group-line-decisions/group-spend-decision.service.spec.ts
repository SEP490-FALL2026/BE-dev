import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { AuditEventInput } from '../../audit/public/audit.types';
import type { ChecklistVerdict } from '../../policies/public/policy-checklist.types';
import type { AccessRequestRecord } from '../access-request/access-request.types';
import { PolicyCrossCheckUnconfirmedError } from '../policy-cross-check/policy-cross-check.errors';
import type { CrossCheckInput, CrossCheckResult } from '../policy-cross-check/policy-cross-check.types';
import { GroupSpendChecklist } from './group-spend-checklist.service';
import { GroupSpendDecisionService } from './group-spend-decision.service';
import type { GroupSpendRecordService } from './group-spend-record.service';

const tx = {} as DbTx;
const actor = {
  appUserId: 'user',
  subject: 'user',
  directRoles: [],
  employeeId: 'approver',
  roles: ['SPENDING_APPROVER'],
  sessionId: 'session',
} as AuthenticatedPrincipal;
const lines = [
  { employeeId: 'a', decision: 'APPROVE' as const },
  { employeeId: 'b', decision: 'REJECT' as const, reason: 'Not needed' },
];
const request = {
  id: 'request',
  organizationId: 'org',
  routing: { mode: 'VIA_HEAD' },
  lines: lines.map((line) => ({ employeeId: line.employeeId, state: 'NEED_CONFIRMED' })),
} as AccessRequestRecord;
const step = { id: 'step', assigneeEmployeeId: 'approver' };
const verdict: ChecklistVerdict = {
  policyVersionId: 'policy',
  versionNumber: 1,
  stepCode: '1.7',
  hasNo: false,
  noItems: [],
  answers: [{ itemCode: '1.7-08', answer: 'YES', check: 'PERSON', crossCheck: 'SAME_GROUP_HELD' }],
};
const mismatch: CrossCheckResult = {
  requestId: 'request',
  lineEmployeeId: 'a',
  questionCode: '1.7-08',
  answer: 'YES',
  systemResult: 'FAIL',
  factCode: 'SAME_GROUP_HELD',
};
const input = {
  lines,
  checklist: { policyVersionId: 'policy', answers: [] },
  analysisId: 'analysis',
  confirmations: [{ employeeId: 'a', questionCode: '1.7-08' }],
};

function build() {
  const preconditions = { require: jest.fn().mockResolvedValue({ request, step, confirmed: lines }) };
  const policies = {
    judge: jest.fn().mockResolvedValue({ verdict, autoReason: null }),
    record: jest.fn().mockResolvedValue(undefined),
  };
  const cross = {
    check: jest.fn<Promise<CrossCheckResult[]>, [DbTx, CrossCheckInput]>().mockResolvedValue([mismatch]),
  };
  const audit = { record: jest.fn<Promise<void>, [DbTx, AuditEventInput]>().mockResolvedValue(undefined) };
  const checklist = new GroupSpendChecklist(policies as never, cross as never, audit as never);
  const checks = {
    run: jest.fn().mockResolvedValue({
      status: 'CHECKED',
      check: { id: 'check', outcome: 'WITHIN_BASE', blockReasons: [], overByMinor: null },
    }),
  };
  const effects = {
    returnByApprover: jest.fn().mockResolvedValue({ requestState: 'AWAITING_SPEND_SUBMISSION' }),
    sendBack: jest.fn(),
  };
  const records = {
    record: jest
      .fn<ReturnType<GroupSpendRecordService['record']>, Parameters<GroupSpendRecordService['record']>>()
      .mockResolvedValue({ requestState: 'AWAITING_EXECUTION' }),
  };
  const service = new GroupSpendDecisionService(
    { run: (fn: (client: DbTx) => unknown) => fn(tx) } as never,
    preconditions as never,
    checklist,
    checks as never,
    { ofStep: jest.fn().mockResolvedValue(null) } as never,
    effects as never,
    records as never,
  );
  return { preconditions, policies, cross, audit, checks, effects, records, service };
}

describe('group spend confirmation commits only approved decisions', () => {
  it.each([false, true])('forwards optional current cross-check context %s for the hold (D-26)', async (present) => {
    const f = build();
    f.cross.check.mockResolvedValue(present ? [mismatch] : []);
    await f.service.decide(actor, 'request', input);
    const kept = f.records.record.mock.calls[0][3];
    if (present)
      expect(kept.crossCheck).toEqual({
        results: [mismatch],
        confirmations: [{ requestId: 'request', lineEmployeeId: 'a', questionCode: '1.7-08' }],
      });
    else expect(kept).not.toHaveProperty('crossCheck');
  });
  it.each([undefined, 'analysis'])(
    'forwards optional analysisId %s to the spend record before recording one override',
    async (analysisId) => {
      const f = build();
      await f.service.decide(actor, 'request', { ...input, analysisId });
      const recorded = f.records.record.mock.calls[0] as unknown as [
        DbTx,
        AuthenticatedPrincipal,
        AccessRequestRecord,
        { analysisId?: string; verdicts: unknown[] },
      ];
      expect(recorded[3].verdicts).toEqual(lines);
      if (analysisId) expect(recorded[3]).toHaveProperty('analysisId', 'analysis');
      else expect(recorded[3]).not.toHaveProperty('analysisId');
      expect(f.audit.record).toHaveBeenCalledTimes(1);
      expect(f.records.record.mock.invocationCallOrder[0]).toBeLessThan(f.audit.record.mock.invocationCallOrder[0]);
      expect(f.checks.run).toHaveBeenCalledWith(
        tx,
        request,
        'SPEND_DECISION',
        actor,
        expect.any(Date),
        expect.objectContaining({ scoped: 1, employeeIds: ['a'] }),
      );
    },
  );
  it('writes nothing when an approved line still needs confirmation', async () => {
    const f = build();
    f.cross.check.mockRejectedValue(new PolicyCrossCheckUnconfirmedError([mismatch]));
    await expect(f.service.decide(actor, 'request', input)).rejects.toBeInstanceOf(PolicyCrossCheckUnconfirmedError);
    expect(f.checks.run).not.toHaveBeenCalled();
    expect(f.records.record).not.toHaveBeenCalled();
    expect(f.policies.record).not.toHaveBeenCalled();
    expect(f.audit.record).not.toHaveBeenCalled();
  });
  it('records no checklist or override when the approved subset fails the budget recheck', async () => {
    const f = build();
    f.checks.run.mockResolvedValue({
      status: 'CHECKED',
      check: { id: 'check', outcome: 'BLOCKED', blockReasons: ['OVER_RESERVE'], overByMinor: 10n },
    });
    await expect(f.service.decide(actor, 'request', input)).resolves.toMatchObject({
      status: 'BOUNCED',
      to: 'HEAD',
      reasons: ['OVER_RESERVE'],
    });
    expect(f.records.record).not.toHaveBeenCalled();
    expect(f.policies.record).not.toHaveBeenCalled();
    expect(f.audit.record).not.toHaveBeenCalled();
  });
  it.each(['RETURN', 'REJECT'] as const)(
    '%s skips holdings and forwards correlation to the existing writer',
    async (decision) => {
      const f = build();
      await f.service.decide(actor, 'request', {
        ...input,
        lines: lines.map((line) => ({ employeeId: line.employeeId, decision, reason: 'Clarify' })),
      });
      expect(f.cross.check).not.toHaveBeenCalled();
      expect(f.audit.record).not.toHaveBeenCalled();
      if (decision === 'RETURN')
        expect(f.effects.returnByApprover).toHaveBeenCalledWith(
          tx,
          actor,
          request,
          step,
          expect.objectContaining({ analysisId: 'analysis', reason: 'Clarify' }),
        );
      else
        expect(f.records.record).toHaveBeenCalledWith(
          tx,
          actor,
          request,
          expect.objectContaining({ analysisId: 'analysis' }),
        );
    },
  );
  it('keeps pending-step and line-membership guards before checklist and evidence', async () => {
    const f = build();
    f.preconditions.require.mockRejectedValue(new Error('GROUP_REQUEST.LINES_MISMATCH'));
    await expect(f.service.decide(actor, 'request', input)).rejects.toThrow('GROUP_REQUEST.LINES_MISMATCH');
    expect(f.policies.judge).not.toHaveBeenCalled();
    expect(f.cross.check).not.toHaveBeenCalled();
  });
});
