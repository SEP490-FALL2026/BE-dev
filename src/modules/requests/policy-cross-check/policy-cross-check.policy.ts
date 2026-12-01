import type { ChecklistDecision } from '../../policies/public/policy-checklist.types';
import { MAX_CROSS_CHECK_CANDIDATES } from '../access-request/access-request.types';
import type { CrossCheckConfirmation, CrossCheckResult, CrossCheckSource } from './policy-cross-check.types';

export function crossCheckKey(requestId: string, lineEmployeeId?: string | null): string {
  return lineEmployeeId ? `${requestId}:${lineEmployeeId}` : requestId;
}

export function evaluateCrossChecks(sources: readonly CrossCheckSource[]): CrossCheckResult[] {
  return sources.map((source): CrossCheckResult => {
    const base = {
      requestId: source.requestId,
      lineEmployeeId: source.lineEmployeeId,
      questionCode: source.questionCode,
      answer: source.answer,
    };
    if (source.planId === null) return { ...base, systemResult: 'PASS', factCode: 'DATA_MISSING' };
    if (source.truncated || source.similarPlanIds.length > MAX_CROSS_CHECK_CANDIDATES) {
      return { ...base, systemResult: 'NOT_CHECKED', factCode: 'DATA_MISSING' };
    }
    const similar = new Set(source.similarPlanIds);
    const held = [...new Set(source.heldPlanIds)].filter((id) => id !== source.planId && similar.has(id));
    const heldPlans = held.flatMap((planId) => {
      const planName = source.heldPlanNames.get(planId);
      return planName === undefined ? [] : [{ planId, planName }];
    });
    return held.length
      ? {
          ...base,
          systemResult: 'FAIL',
          factCode: 'SAME_GROUP_HELD',
          heldPlanName: source.heldPlanNames.get(held[0]),
          ...(heldPlans.length === 0 ? {} : { heldPlans }),
          ...(source.employeeId === undefined ? {} : { employeeId: source.employeeId }),
          groupName: source.groupName ?? undefined,
        }
      : { ...base, systemResult: 'PASS', factCode: 'SAME_GROUP_HELD' };
  });
}

export function findMismatches(
  results: readonly CrossCheckResult[],
  confirmations: readonly CrossCheckConfirmation[],
  decision: ChecklistDecision,
): CrossCheckResult[] {
  if (decision !== 'APPROVE') return [];
  const confirmed = new Set(
    confirmations.map((item) => `${crossCheckKey(item.requestId, item.lineEmployeeId)}:${item.questionCode}`),
  );
  return results.filter(
    (item) =>
      item.systemResult === 'FAIL' &&
      item.answer === 'YES' &&
      !confirmed.has(`${crossCheckKey(item.requestId, item.lineEmployeeId)}:${item.questionCode}`),
  );
}

/** The evidence a guarded decision may show; internal checklist answers never cross this boundary. */
export function mismatchEvidenceOf(item: CrossCheckResult) {
  return {
    questionCode: item.questionCode,
    factCode: 'SAME_GROUP_HELD' as const,
    ...(item.heldPlanName === undefined ? {} : { heldPlanName: item.heldPlanName }),
    ...(item.heldPlans === undefined ? {} : { heldPlans: [...item.heldPlans] }),
    ...(item.groupName === undefined ? {} : { groupName: item.groupName }),
    ...(item.lineEmployeeId === null ? {} : { employeeId: item.lineEmployeeId }),
  };
}
