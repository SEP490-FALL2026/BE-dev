import { addDays, type BusinessDate } from '../../../../core/business-date';
import type { RenewalChainRow } from '../../seat-history/assignment-chain.repo';

export type EndingPlan =
  | { kind: 'PLAIN' }
  | { kind: 'CARRIED'; endedOn: BusinessDate; held: string | null; cancel: readonly string[] }
  | { kind: 'ENDED_ALREADY'; endedOn: BusinessDate };

function allowsEndedCompletion(facts: EndedRenewalFacts, today: BusinessDate): boolean {
  return (
    !facts.failed &&
    !facts.cancelled &&
    facts.validUntil <= today &&
    facts.validUntil === facts.nextPeriodStart &&
    !facts.hasSuccessor
  );
}

export interface EndedRenewalFacts {
  validUntil: BusinessDate;
  failed: boolean;
  cancelled: boolean;
  nextPeriodStart: BusinessDate | null;
  hasSuccessor: boolean;
}

/** The right to end today and the future carries to cancel, in reverse renewal order. */
export function endingPlanOf(
  chain: readonly RenewalChainRow[],
  today: BusinessDate,
  ended?: EndedRenewalFacts,
): EndingPlan {
  if (ended && allowsEndedCompletion(ended, today)) {
    return { kind: 'ENDED_ALREADY', endedOn: ended.validUntil };
  }
  const first = chain[0];
  if (first?.source !== 'RENEWAL_CARRY' || first.validUntil !== null || first.validFrom <= today) {
    return { kind: 'PLAIN' };
  }

  const cancel: string[] = [];
  for (const right of chain) {
    if (right.validFrom > today) {
      cancel.push(right.assignmentId);
    } else if (right.validUntil !== null && today < right.validUntil) {
      const earliest = addDays(right.validFrom, 1);
      return { kind: 'CARRIED', endedOn: today < earliest ? earliest : today, held: right.assignmentId, cancel };
    } else {
      break;
    }
  }

  return { kind: 'CARRIED', endedOn: today, held: null, cancel };
}
