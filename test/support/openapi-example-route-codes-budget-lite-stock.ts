import type { RouteErrorStatus } from './openapi-example-manifest';

/**
 * Part of ROUTE_ERROR_CODES (budget-lite, stock): each code is raised by `stock-idle-task.service.ts` and mapped in
 * `stock-idle-task.http-errors.ts`. `stockReviewList` and `stockIdleTaskList` answer only the codes every route of their kind answers (an
 * unended month is a VALIDATION_ERROR of `stock-review.http-errors.ts`).
 */
export const ROUTE_ERROR_CODES_BUDGET_LITE_STOCK: Readonly<
  Record<string, Partial<Record<RouteErrorStatus, readonly string[]>>>
> = {
  stockIdleTaskOutcome: {
    '403': ['STOCK_IDLE_TASK.NOT_ASSIGNEE'],
    '404': ['STOCK_IDLE_TASK.NOT_FOUND'],
    '409': ['STOCK_IDLE_TASK.ALREADY_DONE'],
  },
};
