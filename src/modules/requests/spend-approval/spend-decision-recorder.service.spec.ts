import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { AuditEventInput } from '../../audit/public/audit.types';
import type { AccessRequestRecord } from '../access-request/access-request.types';
import type { SpendStepRecord } from '../spend/spend-step.repo';
import type { CrossCheckResult } from '../policy-cross-check/policy-cross-check.types';
import { SpendDecisionRecorder } from './spend-decision-recorder.service';

const tx = {} as DbTx;
const actor: AuthenticatedPrincipal = {
  appUserId: 'account',
  subject: 'account',
  employeeId: 'approver',
  sessionId: 'session',
  roles: ['SPENDING_APPROVER'],
  directRoles: ['SPENDING_APPROVER'],
};
const request = {
  id: 'request',
  organizationId: 'org',
  departmentId: 'department',
  type: 'PERSONAL_GRANT',
  beneficiaryEmployeeIds: ['person'],
  routing: { mode: 'VIA_HEAD' },
} as unknown as AccessRequestRecord;
const of = { request, step: { id: 'step' } as SpendStepRecord, now: new Date('2026-11-30T00:00:00.000Z') };
const result: CrossCheckResult = {
  requestId: 'request',
  lineEmployeeId: null,
  questionCode: '1.7-08',
  answer: 'YES',
  systemResult: 'FAIL',
  factCode: 'SAME_GROUP_HELD',
};
const decided = {
  decision: 'APPROVED' as const,
  checkId: 'check',
  reason: null,
  usesReserve: false,
  reserveReason: null,
  analysisId: '019a0000-0000-7000-8000-000000000009',
  crossCheck: {
    results: [result],
    confirmations: [{ requestId: 'request', questionCode: '1.7-08', note: 'Both needed' }],
  },
};

function build() {
  const decisions = { record: jest.fn().mockResolvedValue(undefined) };
  const effects = { hold: jest.fn().mockResolvedValue(undefined) };
  const audit = { record: jest.fn<Promise<void>, [DbTx, AuditEventInput]>().mockResolvedValue(undefined) };
  const checklists = { hasConfirmedCrossCheck: jest.fn().mockResolvedValue(false) };
  const service = new SpendDecisionRecorder(
    {} as never,
    decisions as never,
    effects as never,
    audit as never,
    {} as never,
    { ended: jest.fn() } as never,
    { check: jest.fn() } as never,
    checklists as never,
  );
  return { service, decisions, effects, audit, checklists };
}

describe('spend decision audit cross-check metadata', () => {
  it('records one override only after the decision and commitment hold, and correlates the regular audit', async () => {
    const f = build();
    await f.service.record(tx, actor, of, decided);
    const events = f.audit.record.mock.calls.map(([, event]) => event);
    expect(events.map((event) => event.action)).toEqual([
      'ACCESS_REQUEST.SPEND_APPROVED',
      'ACCESS_REQUEST.CROSS_CHECK_OVERRIDDEN',
    ]);
    expect(events[0].after).toMatchObject({ analysisId: decided.analysisId });
    expect(events[1].after).toEqual({
      stepCode: '1.7',
      questionCodes: ['1.7-08'],
      decision: 'APPROVE',
      notes: ['Both needed'],
      analysisId: decided.analysisId,
    });
    expect(f.decisions.record.mock.invocationCallOrder[0]).toBeLessThan(f.effects.hold.mock.invocationCallOrder[0]);
    expect(f.effects.hold.mock.invocationCallOrder[0]).toBeLessThan(f.audit.record.mock.invocationCallOrder[0]);
  });
  it('emits no audit when the commitment cannot be held', async () => {
    const f = build();
    f.effects.hold.mockRejectedValue(new Error('hold failed'));
    await expect(f.service.record(tx, actor, of, decided)).rejects.toThrow('hold failed');
    expect(f.audit.record).not.toHaveBeenCalled();
  });
  it('does not turn stale evidence or a refusal into an override', async () => {
    for (const changed of [
      { ...decided, crossCheck: { ...decided.crossCheck, results: [{ ...result, systemResult: 'PASS' as const }] } },
      { ...decided, decision: 'REJECTED' as const, reason: 'Not needed' },
    ]) {
      const f = build();
      await f.service.record(tx, actor, of, changed);
      expect(f.audit.record.mock.calls.map(([, event]) => event.action)).not.toContain(
        'ACCESS_REQUEST.CROSS_CHECK_OVERRIDDEN',
      );
    }
  });
});

describe('commitment flag travels in memory before recording the spend checklist', () => {
  it.each(['current', 'need'] as const)('flags an approval confirmed at %s', async (source) => {
    const f = build();
    f.checklists.hasConfirmedCrossCheck.mockResolvedValue(source === 'need');
    const input =
      source === 'current'
        ? decided
        : {
            ...decided,
            crossCheck: { ...decided.crossCheck, results: [{ ...result, systemResult: 'PASS' as const }] },
          };
    await f.service.record(tx, actor, of, input);
    expect(f.effects.hold).toHaveBeenCalledWith(tx, actor, request, 'check', of.now, undefined, [
      'APPROVED_DESPITE_CROSS_CHECK',
    ]);
    if (source === 'need') expect(f.checklists.hasConfirmedCrossCheck).toHaveBeenCalledWith('request', {}, tx);
  });
  it('keeps the old hold call when neither step confirmed a conflict', async () => {
    const f = build();
    await f.service.record(tx, actor, of, { ...decided, crossCheck: { results: [], confirmations: [] } });
    expect(f.effects.hold).toHaveBeenCalledWith(tx, actor, request, 'check', of.now);
  });
  it('does not flag unconfirmed or stale evidence', async () => {
    const f = build();
    await f.service.record(tx, actor, of, { ...decided, crossCheck: { results: [result], confirmations: [] } });
    expect(f.effects.hold).toHaveBeenCalledWith(tx, actor, request, 'check', of.now);
  });
  it('never queries prior confirmations or holds money for a refusal', async () => {
    const f = build();
    f.checklists.hasConfirmedCrossCheck.mockResolvedValue(true);
    await f.service.record(tx, actor, of, { ...decided, decision: 'REJECTED', reason: 'Not needed' });
    expect(f.checklists.hasConfirmedCrossCheck).not.toHaveBeenCalled();
    expect(f.effects.hold).not.toHaveBeenCalled();
  });
  it('does not silently remove a flag when the prior-need read fails', async () => {
    const f = build();
    f.checklists.hasConfirmedCrossCheck.mockRejectedValue(new Error('need read failed'));
    await expect(
      f.service.record(tx, actor, of, { ...decided, crossCheck: { results: [], confirmations: [] } }),
    ).rejects.toThrow('need read failed');
    expect(f.effects.hold).not.toHaveBeenCalled();
    expect(f.audit.record).not.toHaveBeenCalled();
  });
});
