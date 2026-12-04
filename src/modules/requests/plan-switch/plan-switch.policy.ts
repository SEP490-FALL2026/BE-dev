export interface HeldOtherPlan {
  assignmentId: string;
  planId: string;
  planName: string;
  provisioningType: 'K1' | 'K2';
  revocationUnderWay: boolean;
  renewalOpenRequestId: string | null;
  beingSwitchedByRequestId: string | null;
}

export interface OtherPlanFacts {
  targetType: string;
  held: HeldOtherPlan[];
  openOtherPlanRequest: { requestId: string; planId: string } | null;
}

export type SwitchSourceInvalid =
  'NOT_HELD' | 'NOT_SAME_APPLICATION' | 'SAME_PLAN' | 'TYPE_NOT_SWITCHABLE' | 'NOT_GRANTED' | 'ROLE_RIGHT';

export type SwitchSourceBusy = 'RENEWAL_OPEN' | 'ALREADY_BEING_SWITCHED';

export type Gh4Verdict =
  | { ok: true; switchFrom: HeldOtherPlan | null; untouched: HeldOtherPlan[] }
  | { ok: false; code: 'HOLDS_OTHER_PLAN'; held: HeldOtherPlan[] }
  | { ok: false; code: 'OTHER_PLAN_REQUEST_OPEN'; requestId: string; planId: string }
  | { ok: false; code: 'SWITCH_SOURCE_INVALID'; reason: SwitchSourceInvalid }
  | { ok: false; code: 'SWITCH_SOURCE_BUSY'; reason: SwitchSourceBusy; requestId: string };

export function isSwitchableProvisioningType(type: string): type is 'K1' | 'K2' {
  return type === 'K1' || type === 'K2';
}

export function judgeGh4(
  facts: OtherPlanFacts,
  switchFromAssignmentId: string | null,
  invalidSource: SwitchSourceInvalid | null,
): Gh4Verdict {
  if (!isSwitchableProvisioningType(facts.targetType)) {
    if (switchFromAssignmentId !== null) {
      return {
        ok: false,
        code: 'SWITCH_SOURCE_INVALID',
        reason: invalidSource ?? 'TYPE_NOT_SWITCHABLE',
      };
    }
    return { ok: true, switchFrom: null, untouched: [] };
  }

  if (facts.openOtherPlanRequest !== null) {
    return {
      ok: false,
      code: 'OTHER_PLAN_REQUEST_OPEN',
      requestId: facts.openOtherPlanRequest.requestId,
      planId: facts.openOtherPlanRequest.planId,
    };
  }

  if (switchFromAssignmentId === null) {
    if (facts.held.length === 0) {
      return { ok: true, switchFrom: null, untouched: [] };
    }
    return { ok: false, code: 'HOLDS_OTHER_PLAN', held: facts.held };
  }

  if (invalidSource !== null) {
    return { ok: false, code: 'SWITCH_SOURCE_INVALID', reason: invalidSource };
  }

  const match = facts.held.find((item) => item.assignmentId === switchFromAssignmentId);
  if (!match) {
    return { ok: false, code: 'SWITCH_SOURCE_INVALID', reason: 'NOT_HELD' };
  }

  if (match.renewalOpenRequestId !== null) {
    return {
      ok: false,
      code: 'SWITCH_SOURCE_BUSY',
      reason: 'RENEWAL_OPEN',
      requestId: match.renewalOpenRequestId,
    };
  }

  if (match.beingSwitchedByRequestId !== null) {
    return {
      ok: false,
      code: 'SWITCH_SOURCE_BUSY',
      reason: 'ALREADY_BEING_SWITCHED',
      requestId: match.beingSwitchedByRequestId,
    };
  }

  return {
    ok: true,
    switchFrom: match,
    untouched: facts.held.filter((item) => item.assignmentId !== switchFromAssignmentId),
  };
}
