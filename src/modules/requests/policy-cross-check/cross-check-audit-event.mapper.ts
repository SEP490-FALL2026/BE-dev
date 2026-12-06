import type { AuditEventInput } from '../../audit/public/audit.types';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { ChecklistCrossCheckResult, ChecklistDecision } from '../../policies/public/policy-checklist.types';
import { accessRequestAuditEvent } from '../access-request/access-request-audit-event.mapper';
import type { CrossCheckConfirmation, CrossCheckResult } from './policy-cross-check.types';

const confirmationFor = (row: CrossCheckResult, confirmations: readonly CrossCheckConfirmation[]) =>
  confirmations.find(
    (item) =>
      item.requestId === row.requestId &&
      (item.lineEmployeeId ?? null) === row.lineEmployeeId &&
      item.questionCode === row.questionCode,
  );

export function recordedCrossChecks(
  results: readonly CrossCheckResult[],
  confirmations: readonly CrossCheckConfirmation[],
): ChecklistCrossCheckResult[] {
  return results.map((row) => ({
    subjectId: row.requestId,
    lineEmployeeId: row.lineEmployeeId,
    questionCode: row.questionCode,
    systemResult: row.systemResult,
    ...(row.heldPlans === undefined ? {} : { heldPlans: [...row.heldPlans] }),
    confirmedNote:
      row.systemResult === 'FAIL' && row.answer === 'YES' ? (confirmationFor(row, confirmations)?.note ?? null) : null,
  }));
}

/** Named so a caller that keeps the event in a variable keeps its action literal for the audit action gate. */
export type CrossCheckOverriddenEvent = AuditEventInput<'ACCESS_REQUEST.CROSS_CHECK_OVERRIDDEN'>;

/** Called only after the decision and its checklist have been written in the same transaction. */
export function crossCheckAuditEvent(
  actor: AuthenticatedPrincipal,
  organizationId: string,
  input: {
    requestId: string;
    stepCode: '1.2' | '1.7';
    decision: ChecklistDecision;
    results: readonly CrossCheckResult[];
    confirmations: readonly CrossCheckConfirmation[];
    analysisId?: string;
    employeeIds?: readonly string[];
  },
): CrossCheckOverriddenEvent | null {
  if (input.decision !== 'APPROVE') return null;
  const confirmed = input.results.filter(
    (row) =>
      row.requestId === input.requestId &&
      row.systemResult === 'FAIL' &&
      row.answer === 'YES' &&
      confirmationFor(row, input.confirmations),
  );
  if (confirmed.length === 0) return null;
  const plansByEmployee = new Map<string, Map<string, string>>();
  for (const row of confirmed) {
    const employeeId = row.lineEmployeeId ?? row.employeeId;
    if (employeeId === undefined || row.heldPlans === undefined) continue;
    const plans = plansByEmployee.get(employeeId) ?? new Map<string, string>();
    for (const { planId, planName } of row.heldPlans) plans.set(planId, planName);
    plansByEmployee.set(employeeId, plans);
  }
  const conflicts = [...plansByEmployee].map(([employeeId, plans]) => ({
    employeeId,
    plans: [...plans].map(([planId, planName]) => ({ planId, planName })),
  }));
  return accessRequestAuditEvent(
    actor,
    organizationId,
    'ACCESS_REQUEST.CROSS_CHECK_OVERRIDDEN',
    'ACCESS_REQUEST',
    input.requestId,
    {
      stepCode: input.stepCode,
      questionCodes: [...new Set(confirmed.map((row) => row.questionCode))],
      decision: input.decision,
      notes: confirmed.map((row) => confirmationFor(row, input.confirmations)?.note ?? null),
      ...(conflicts.length === 0 ? {} : { conflicts }),
      ...(input.analysisId === undefined ? {} : { analysisId: input.analysisId }),
      ...(input.employeeIds === undefined ? {} : { employeeIds: [...input.employeeIds] }),
    },
  );
}
