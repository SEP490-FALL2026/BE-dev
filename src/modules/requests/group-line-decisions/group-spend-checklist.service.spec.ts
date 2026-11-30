import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { AuditEventInput } from '../../audit/public/audit.types';
import type { ChecklistVerdict } from '../../policies/public/policy-checklist.types';
import type { AccessRequestRecord } from '../access-request/access-request.types';
import { PolicyCrossCheckUnconfirmedError } from '../policy-cross-check/policy-cross-check.errors';
import type { CrossCheckInput, CrossCheckResult } from '../policy-cross-check/policy-cross-check.types';
import { GroupSpendChecklist } from './group-spend-checklist.service';

const tx = {} as DbTx;
const actor = {
  appUserId: 'user',
  subject: 'user',
  directRoles: [],
  employeeId: 'approver',
  roles: ['SPENDING_APPROVER'],
  sessionId: 'session',
} as AuthenticatedPrincipal;
const request = { id: 'request', organizationId: 'org' } as AccessRequestRecord;
const verdict: ChecklistVerdict = {
  policyVersionId: 'policy',
  versionNumber: 1,
  stepCode: '1.7',
  hasNo: false,
  noItems: [],
  answers: [{ itemCode: '1.7-08', check: 'PERSON', answer: 'YES', crossCheck: 'SAME_GROUP_HELD' }],
};
const lines = [
  { employeeId: 'a', decision: 'APPROVE' as const },
  { employeeId: 'b', decision: 'REJECT' as const, reason: 'Not needed' },
];
const input = {
  lines,
  checklist: { policyVersionId: 'policy', answers: [] },
  analysisId: 'analysis',
  confirmations: [
    { employeeId: 'a', questionCode: '1.7-08', note: 'Both needed' },
    { employeeId: 'b', questionCode: '1.7-08' },
  ],
};
const mismatch: CrossCheckResult = {
  requestId: request.id,
  lineEmployeeId: 'a',
  questionCode: '1.7-08',
  answer: 'YES',
  systemResult: 'FAIL',
  factCode: 'SAME_GROUP_HELD',
};

function build() {
  const checklists = {
    judge: jest.fn().mockResolvedValue({ verdict, autoReason: null }),
    record: jest.fn().mockResolvedValue(undefined),
  };
  const cross = {
    check: jest.fn<Promise<CrossCheckResult[]>, [DbTx, CrossCheckInput]>().mockResolvedValue([mismatch]),
  };
  const audit = { record: jest.fn<Promise<void>, [DbTx, AuditEventInput]>().mockResolvedValue(undefined) };
  const service = new GroupSpendChecklist(checklists as never, cross as never, audit as never);
  return { checklists, cross, audit, service };
}

describe('group spend cross-check is scoped to approved people', () => {
  it('checks only approved lines after judging the checklist, normalizing person confirmation keys', async () => {
    const f = build();
    await f.service.judge(tx, request, lines, input);
    expect(f.cross.check).toHaveBeenCalledWith(tx, {
      stepCode: '1.7',
      decision: 'APPROVE',
      mode: 'ENFORCE',
      items: [{ requestId: 'request', lineEmployeeId: 'a' }],
      answers: verdict.answers,
      confirmations: [
        { requestId: 'request', lineEmployeeId: 'a', questionCode: '1.7-08', note: 'Both needed' },
        { requestId: 'request', lineEmployeeId: 'b', questionCode: '1.7-08' },
      ],
    });
    expect(f.checklists.judge.mock.invocationCallOrder[0]).toBeLessThan(f.cross.check.mock.invocationCallOrder[0]);
    expect(f.checklists.record).not.toHaveBeenCalled();
    expect(f.audit.record).not.toHaveBeenCalled();
  });
  it('propagates an unconfirmed person conflict without writing any checklist or audit', async () => {
    const f = build();
    f.cross.check.mockRejectedValue(new PolicyCrossCheckUnconfirmedError([mismatch]));
    await expect(f.service.judge(tx, request, lines, input)).rejects.toBeInstanceOf(PolicyCrossCheckUnconfirmedError);
    expect(f.checklists.record).not.toHaveBeenCalled();
    expect(f.audit.record).not.toHaveBeenCalled();
  });
  it('keeps cross-check metadata on the approved person and one request audit only', async () => {
    const f = build();
    const answered = await f.service.judge(tx, request, lines, input);
    await f.service.record(tx, actor, request, { answered, decidedAt: new Date('2026-11-30') });
    expect(f.checklists.record).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        subjects: [
          { kind: 'ACCESS_REQUEST', id: 'request', lineEmployeeId: 'a', decision: 'APPROVE' },
          { kind: 'ACCESS_REQUEST', id: 'request', lineEmployeeId: 'b', decision: 'REJECT' },
        ],
      }),
      [
        {
          subjectId: 'request',
          lineEmployeeId: 'a',
          questionCode: '1.7-08',
          systemResult: 'FAIL',
          confirmedNote: 'Both needed',
        },
      ],
    );
    expect(f.audit.record).toHaveBeenCalledTimes(1);
    expect(f.audit.record).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        action: 'ACCESS_REQUEST.CROSS_CHECK_OVERRIDDEN',
        resourceId: 'request',
        after: {
          stepCode: '1.7',
          questionCodes: ['1.7-08'],
          decision: 'APPROVE',
          notes: ['Both needed'],
          employeeIds: ['a'],
          analysisId: 'analysis',
        },
      }),
    );
  });
  it.each(['REJECT', 'RETURN'] as const)('%s never checks holdings or emits an override', async (decision) => {
    const f = build();
    const refused = lines.map((line) => ({ employeeId: line.employeeId, decision, reason: 'Clarify' }));
    const answered = await f.service.judge(tx, request, lines, { ...input, lines: refused });
    await f.service.record(tx, actor, request, { answered, decidedAt: new Date('2026-11-30') });
    expect(f.cross.check).not.toHaveBeenCalled();
    expect(f.audit.record).not.toHaveBeenCalled();
  });
  it('does not turn a stale confirmation whose holdings now pass into an override', async () => {
    const f = build();
    f.cross.check.mockResolvedValue([{ ...mismatch, systemResult: 'PASS' }]);
    const answered = await f.service.judge(tx, request, lines, input);
    await f.service.record(tx, actor, request, { answered, decidedAt: new Date('2026-11-30') });
    expect(f.audit.record).not.toHaveBeenCalled();
    expect(f.checklists.record).toHaveBeenCalledWith(tx, expect.anything(), [
      { subjectId: 'request', lineEmployeeId: 'a', questionCode: '1.7-08', systemResult: 'PASS', confirmedNote: null },
    ]);
  });
  it('keeps policy/reason refusals before cross-checking', async () => {
    const f = build();
    f.checklists.judge.mockRejectedValue(new Error('POLICY.CHECKLIST_HAS_NO'));
    await expect(f.service.judge(tx, request, lines, input)).rejects.toThrow('POLICY.CHECKLIST_HAS_NO');
    expect(f.cross.check).not.toHaveBeenCalled();
  });
});
