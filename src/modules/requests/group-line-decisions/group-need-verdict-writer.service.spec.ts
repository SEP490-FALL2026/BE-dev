import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { AuditEventInput } from '../../audit/public/audit.types';
import type { AccessRequestRecord, NeedStepWithDecision } from '../access-request/access-request.types';
import { GroupNeedVerdictWriter } from './group-need-verdict-writer.service';

const tx = {} as DbTx;
const actor = {
  appUserId: 'user',
  subject: 'user',
  directRoles: [],
  employeeId: 'head',
  roles: ['MANAGER'],
  sessionId: 'session',
} as AuthenticatedPrincipal;
const request = { id: 'request', organizationId: 'org', requesterEmployeeId: 'requester' } as AccessRequestRecord;
const decided = {
  request,
  step: { id: 'step' } as NeedStepWithDecision,
  verdicts: [
    { employeeId: 'a', decision: 'APPROVE' as const },
    { employeeId: 'b', decision: 'REJECT' as const, reason: 'Not needed' },
  ],
  deciderRole: 'MANAGER' as const,
  now: new Date('2026-11-30'),
};

describe('group need verdict audit metadata', () => {
  it.each([undefined, 'analysis'])('retains per-line decisions and optional analysisId %s', async (analysisId) => {
    const lines = { move: jest.fn().mockResolvedValue(undefined) };
    const decisions = { insertMany: jest.fn().mockResolvedValue(undefined) };
    const audit = { record: jest.fn<Promise<void>, [DbTx, AuditEventInput]>().mockResolvedValue(undefined) };
    const outcomes = { ended: jest.fn().mockResolvedValue(undefined) };
    const service = new GroupNeedVerdictWriter(
      lines as never,
      decisions as never,
      audit as never,
      outcomes as never,
      {} as never,
    );
    await service.write(tx, actor, { ...decided, analysisId });
    expect(lines.move).toHaveBeenCalledTimes(2);
    expect(outcomes.ended).toHaveBeenCalledWith(tx, request, ['b'], decided.now);
    expect(audit.record.mock.calls.map(([, event]) => event.action)).toEqual([
      'ACCESS_REQUEST.LINE_NEED_DECIDED',
      'ACCESS_REQUEST.LINE_NEED_DECIDED',
    ]);
    for (const [, event] of audit.record.mock.calls) {
      if (analysisId) expect(event.after).toMatchObject({ analysisId: 'analysis' });
      else expect(event.after).not.toHaveProperty('analysisId');
    }
  });
  it('emits one confirmed override with the approved conflicting employeeIds only after writing lines', async () => {
    const lines = { move: jest.fn().mockResolvedValue(undefined) };
    const audit = { record: jest.fn<Promise<void>, [DbTx, AuditEventInput]>().mockResolvedValue(undefined) };
    const service = new GroupNeedVerdictWriter(
      lines as never,
      { insertMany: jest.fn() } as never,
      audit as never,
      { ended: jest.fn() } as never,
      {} as never,
    );
    await service.write(tx, actor, {
      ...decided,
      analysisId: 'analysis',
      crossCheck: {
        results: [
          {
            requestId: 'request',
            lineEmployeeId: 'a',
            questionCode: '1.2-08',
            answer: 'YES',
            systemResult: 'FAIL',
            factCode: 'SAME_GROUP_HELD',
          },
        ],
        confirmations: [{ requestId: 'request', lineEmployeeId: 'a', questionCode: '1.2-08' }],
      },
    });
    const event = audit.record.mock.calls.at(-1)?.[1];
    expect(event).toMatchObject({
      action: 'ACCESS_REQUEST.CROSS_CHECK_OVERRIDDEN',
      resourceId: 'request',
      after: {
        stepCode: '1.2',
        questionCodes: ['1.2-08'],
        decision: 'APPROVE',
        notes: [null],
        employeeIds: ['a'],
        analysisId: 'analysis',
      },
    });
    expect(
      audit.record.mock.calls.filter(([, e]) => e.action === 'ACCESS_REQUEST.CROSS_CHECK_OVERRIDDEN'),
    ).toHaveLength(1);
    expect(lines.move.mock.invocationCallOrder[1]).toBeLessThan(audit.record.mock.invocationCallOrder.at(-1) as number);
  });
});
