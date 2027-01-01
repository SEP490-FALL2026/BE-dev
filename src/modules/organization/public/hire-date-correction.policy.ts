import type { BusinessDate } from '../../../core/business-date';

/**
 * Why a correction of a hire date that has already passed is refused, in the exact order judged (SPEC S12, `D31-30`).
 * Pure: no store, no clock; shared by `POST /employees/:id/hire-date-corrections` and `ops:record-super-admin-event profile-correct`.
 */
export type HireDateCorrectionProblem =
  'HIRE_DATE_NOT_PASSED' | 'HIRE_DATE_IN_FUTURE' | 'HIRE_DATE_AFTER_PLACEMENT' | 'CONTRACT_END_BEFORE_HIRE';

export interface HireDateCorrectionFacts {
  current: BusinessDate;
  next: BusinessDate;
  today: BusinessDate;
  firstPlacedOn: BusinessDate | null;
  contractEndDate: BusinessDate | null;
}

/**
 * Judges whether a past hire date may move to `next`:
 * 1. The current hire date must already have passed (today or earlier); a future one uses the normal route.
 * 2. The new hire date cannot be in the future.
 * 3. The new hire date cannot be after the person's earliest department placement.
 * 4. The new hire date cannot be after the person's contract end date.
 */
export function hireDateCorrectionProblem(facts: HireDateCorrectionFacts): HireDateCorrectionProblem | null {
  if (facts.current > facts.today) return 'HIRE_DATE_NOT_PASSED';
  if (facts.next > facts.today) return 'HIRE_DATE_IN_FUTURE';
  if (facts.firstPlacedOn !== null && facts.next > facts.firstPlacedOn) return 'HIRE_DATE_AFTER_PLACEMENT';
  if (facts.contractEndDate !== null && facts.next > facts.contractEndDate) return 'CONTRACT_END_BEFORE_HIRE';

  return null;
}
