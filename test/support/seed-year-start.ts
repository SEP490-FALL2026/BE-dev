import { dayOffset } from '../../src/cli/seed/demo-dates';
import { lastClosedMonth } from '../../src/cli/seed/steps/budget-targets';

/** Excludes K1 assignments granted from a Request (e.g. 3-month ChatGPT Plus grants ending before year-end). */
export const K1_REQUEST_GRANTS_EXCLUDED_SQL = `NOT EXISTS (
  SELECT 1
    FROM plans p
    JOIN provisioning_tasks pt ON pt.assignment_id = la.id
   WHERE p.id = la.plan_id
     AND p.provisioning_type = 'K1'
     AND pt.request_id IS NOT NULL
)`;

export function expectedPoolRatio(today: string): { min: number; max: number } {
  return lastClosedMonth(today) < 1 ? { min: 0, max: 0 } : { min: 0.85, max: 0.95 };
}

export function expectedEndDatesBeforeFloor(today: string): number {
  const floor = [`${today.slice(0, 4)}-12-30`, dayOffset(today, 45)].sort().pop()!;
  return `${today.slice(0, 4)}-12-31` < floor ? 16 : 0;
}

/** Shared expected ghost-seat recommendation counts across seed integration suites (seed-rerun & VD-7A4). */
export const EXPECTED_GHOST_RECOMMENDATIONS: Record<string, number> = {
  'G1:OPEN': 10,
  'G2:RECLAIM_DECIDED': 3,
  'G2:OPEN': 2,
  'G3:AWAITING_DECISION': 2,
  'G3:WAITING_FOR_HEAD': 1,
  'G4:AWAITING_DECISION': 1,
  'G4:CLOSED': 2,
  'G4:OPEN': 4,
  'G4:RECLAIM_DECIDED': 1,
  'G4:WAITING_FOR_HEAD': 1,
};
