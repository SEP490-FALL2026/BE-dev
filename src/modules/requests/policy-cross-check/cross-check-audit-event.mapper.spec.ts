import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { crossCheckAuditEvent, recordedCrossChecks } from './cross-check-audit-event.mapper';
import { mismatchEvidenceOf } from './policy-cross-check.policy';
import type { CrossCheckResult } from './policy-cross-check.types';

const actor: AuthenticatedPrincipal = {
  appUserId: 'user',
  subject: 'user',
  employeeId: 'head',
  directRoles: [],
  roles: ['MANAGER'],
  sessionId: 'session',
};
const row: CrossCheckResult = {
  requestId: 'r1',
  lineEmployeeId: null,
  questionCode: '1.2-08',
  answer: 'YES',
  systemResult: 'FAIL',
  factCode: 'SAME_GROUP_HELD',
  heldPlanName: 'Editor',
  groupName: 'Design',
};
const confirmations = [{ requestId: 'r1', questionCode: '1.2-08', note: 'Both needed' }];

describe('confirmed cross-check audit and checklist metadata', () => {
  it.each([undefined, ['person']])(
    'forwards optional group employeeIds %j without changing a single-person event',
    (employeeIds) => {
      const input = {
        requestId: 'r1',
        stepCode: '1.2' as const,
        decision: 'APPROVE' as const,
        results: [row],
        confirmations,
        employeeIds,
      };
      const event = crossCheckAuditEvent(actor, 'org', input);
      if (employeeIds) expect(event?.after).toMatchObject({ employeeIds: ['person'] });
      else expect(event?.after).not.toHaveProperty('employeeIds');
    },
  );
  it('writes one request event with unique questions, notes and an optional analysis reference', () => {
    expect(
      crossCheckAuditEvent(actor, 'org', {
        requestId: 'r1',
        stepCode: '1.2',
        decision: 'APPROVE',
        results: [row],
        confirmations,
        analysisId: 'analysis',
      }),
    ).toEqual({
      organizationId: 'org',
      actorKind: 'USER',
      actorAppUserId: 'user',
      actorRoles: ['MANAGER'],
      action: 'ACCESS_REQUEST.CROSS_CHECK_OVERRIDDEN',
      resourceType: 'ACCESS_REQUEST',
      resourceId: 'r1',
      before: null,
      after: {
        stepCode: '1.2',
        questionCodes: ['1.2-08'],
        decision: 'APPROVE',
        notes: ['Both needed'],
        analysisId: 'analysis',
      },
      correlationId: 'session',
    });
  });
  it.each(['RETURN', 'REJECT'] as const)('never records an override for %s', (decision) => {
    expect(
      crossCheckAuditEvent(actor, 'org', { requestId: 'r1', stepCode: '1.2', decision, results: [row], confirmations }),
    ).toBeNull();
  });
  it('ignores stale, foreign and different-line confirmations', () => {
    for (const candidate of [
      { ...row, systemResult: 'PASS' as const },
      { ...row, requestId: 'r2' },
      { ...row, lineEmployeeId: 'person' },
      { ...row, answer: 'NO' as const },
    ]) {
      expect(
        crossCheckAuditEvent(actor, 'org', {
          requestId: 'r1',
          stepCode: '1.2',
          decision: 'APPROVE',
          results: [candidate],
          confirmations,
        }),
      ).toBeNull();
    }
  });
  it('keeps a note-less confirmation as null while retaining the failed system result', () => {
    expect(recordedCrossChecks([row], [{ requestId: 'r1', questionCode: '1.2-08' }])).toEqual([
      { subjectId: 'r1', lineEmployeeId: null, questionCode: '1.2-08', systemResult: 'FAIL', confirmedNote: null },
    ]);
    expect(recordedCrossChecks([{ ...row, systemResult: 'PASS' }], confirmations)[0].confirmedNote).toBeNull();
  });
  it('projects only evidence into an item result', () => {
    expect(mismatchEvidenceOf(row)).toEqual({
      questionCode: '1.2-08',
      factCode: 'SAME_GROUP_HELD',
      heldPlanName: 'Editor',
      groupName: 'Design',
    });
  });
  it('records each confirmed beneficiary and their conflicting plans separately', () => {
    const planA = { planId: 'plan-a', planName: 'Editor' };
    const planB = { planId: 'plan-b', planName: 'Designer' };
    const results = [
      { ...row, lineEmployeeId: 'a', heldPlans: [planA] },
      { ...row, lineEmployeeId: 'b', heldPlans: [planB] },
    ];
    const approvals = results.map(({ requestId, lineEmployeeId, questionCode }) => ({
      requestId,
      lineEmployeeId,
      questionCode,
    }));
    expect(recordedCrossChecks(results, approvals)).toMatchObject([
      { lineEmployeeId: 'a', heldPlans: [planA] },
      { lineEmployeeId: 'b', heldPlans: [planB] },
    ]);
    expect(
      crossCheckAuditEvent(actor, 'org', {
        requestId: 'r1',
        stepCode: '1.2',
        decision: 'APPROVE',
        results,
        confirmations: approvals,
      })?.after,
    ).toMatchObject({
      conflicts: [
        { employeeId: 'a', plans: [planA] },
        { employeeId: 'b', plans: [planB] },
      ],
    });
  });
});
