/**
 * The exported operations of the review of the accounts at the vendors and of the cases outside the process (`RC-2`, `SBF-08`, `SBF-07a`), of the seat-months (`SM-1`) and of the close of a month (`RV-1`), a part of
 * `API_COVERAGE_MANIFEST` kept in a file of its own so the manifest stays under the size of a support file. Add entries and HTTP tests together.
 */
export const API_COVERAGE_REVIEW: readonly string[] = [
  'GET /api/v1/access-requests/{id}/decision-analysis',
  'GET /api/v1/request-tickets/{id}/decision-analysis',
  'POST /api/v1/access-requests/{id}/decision-analysis/feedback',
  'GET /api/v1/decision-analyses',
  'POST /api/v1/purchase-invoice-readings',
  'GET /api/v1/purchase-invoice-readings/{id}',
  'GET /api/v1/vendor-account-discrepancies',
  'POST /api/v1/vendor-account-discrepancies/{id}/decision',
  'GET /api/v1/out-of-process-cases',
  'POST /api/v1/out-of-process-cases/{id}/closure',
  'GET /api/v1/seat-month-charges',
  'POST /api/v1/budget-review-periods',
  'GET /api/v1/budget-review-periods',
  'GET /api/v1/budget-review-periods/{id}',
  'POST /api/v1/budget-review-periods/{id}/signature',
  'PUT /api/v1/budget-review-periods/{id}/lines/{costCenterId}/explanation',
  'POST /api/v1/budget-adjustments',
  'GET /api/v1/budget-adjustments',
  'POST /api/v1/budget-adjustments/{id}/decision',
  'POST /api/v1/budget-adjustment-requests',
  'GET /api/v1/budget-adjustment-requests',
  'POST /api/v1/budget-adjustment-requests/{id}/decline',
];
