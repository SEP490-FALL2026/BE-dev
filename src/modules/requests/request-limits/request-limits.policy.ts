// GH-1: GH-4 and held seats are checked by callers.
import type { LimitExemption } from '../access-request/access-request.types';

export type { LimitExemption };
export type LimitRefusal = 'HAS_OPEN_REQUEST';

/** A request for new access of the person that is still open, as GH-1 reads it. */
export interface OpenNewRequest {
  requestId: string;
  /** Null for a proposal of software that is not in the catalog yet: it matches no plan for GH-1. */
  planId: string | null;
}

export interface LimitFacts {
  /** The plan asked for; null for a proposal of software that is not in the catalog. */
  planId: string | null;
  /** The requests for new access of the person that are still open, for the duplicate of the plan (GH-1). */
  openNew: readonly OpenNewRequest[];
  /**
   * Every request for new access the person has open, including exempt requests sent during grace: what a request in the grace of a
   * transfer is judged against for a duplicate of its plan. Absent: the same as `openNew`.
   */
  openIncludingExempt?: readonly OpenNewRequest[];
  /** The request is exempt: `ROLE_ENDED` from GH-1. */
  exemption: LimitExemption | null;
}

export interface LimitVerdict {
  refusal: LimitRefusal | null;
  /** The open request of the same plan (GH-1), when that is the refusal. */
  openRequestId: string | null;
}

/** Finds an open request for `planId` under GH-1 when not exempt. */
export function openRequestOfPlan(input: {
  planId: string | null;
  exemption: LimitExemption | null;
  openNew: readonly OpenNewRequest[];
}): OpenNewRequest | undefined {
  if (input.planId === null || input.exemption !== null) return undefined;

  return input.openNew.find((open) => open.planId === input.planId);
}

export function judgeNewRequestLimits(facts: LimitFacts): LimitVerdict {
  const samePlan = openRequestOfPlan(facts);
  return samePlan
    ? { refusal: 'HAS_OPEN_REQUEST', openRequestId: samePlan.requestId }
    : { refusal: null, openRequestId: null };
}
