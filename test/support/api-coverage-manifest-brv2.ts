/** The new operations of budget-review-v2. One block for each lane: a lane writes into its own block only. */

// L2 review
const L2_REVIEW: readonly string[] = [
  'GET /api/v1/budget-review-figures',
  'POST /api/v1/budget-review-periods/{id}/confirmation-challenges',
];

// L3 transfer
const L3_TRANSFER: readonly string[] = [];

// L4 issue
const L4_ISSUE: readonly string[] = [];

export const API_COVERAGE_BRV2: readonly string[] = [...L2_REVIEW, ...L3_TRANSFER, ...L4_ISSUE];
