/** The new operations of budget-review-v2. One block for each lane: a lane writes into its own block only. */

// L2 review
const L2_REVIEW: readonly string[] = [
  'GET /api/v1/budget-review-figures',
  'POST /api/v1/budget-review-explanations/attachments',
  'POST /api/v1/budget-review-periods/{id}/confirmation-challenges',
];

// L3 transfer
const L3_TRANSFER: readonly string[] = [
  'POST /api/v1/budget-adjustment-requests/attachments',
  'POST /api/v1/budget-adjustment-requests',
  'GET /api/v1/budget-adjustment-requests',
  'POST /api/v1/budget-adjustment-requests/{id}/decline',
  'POST /api/v1/budget-adjustments/confirmation-challenges',
];

// L4 issue
const L4_ISSUE: readonly string[] = [
  'POST /api/v1/budget-version-issuances/confirmation-challenges',
  'POST /api/v1/budget-version-issuances',
];

export const API_COVERAGE_BRV2: readonly string[] = [
  ...L2_REVIEW,
  ...L3_TRANSFER,
  ...L4_ISSUE,
  'GET /api/v1/departments/{id}/budget-cycles',
];
