/** The operations of the stock review and the stock tasks (budget-lite H4, H5). */
export const API_COVERAGE_BUDGET_LITE_STOCK: readonly string[] = [
  'GET /api/v1/stock-reviews',
  'GET /api/v1/stock-idle-tasks',
  'POST /api/v1/stock-idle-tasks/{id}/outcome',
];
