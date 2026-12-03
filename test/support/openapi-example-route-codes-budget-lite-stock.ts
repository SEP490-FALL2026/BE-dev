import type { RouteErrorStatus } from './openapi-example-manifest';

/**
 * Part of ROUTE_ERROR_CODES (budget-lite, stock): `stockReviewList` answers only the codes every route of its kind answers (an unended month is
 * a VALIDATION_ERROR of `stock-review.http-errors.ts`).
 */
export const ROUTE_ERROR_CODES_BUDGET_LITE_STOCK: Readonly<
  Record<string, Partial<Record<RouteErrorStatus, readonly string[]>>>
> = {};
