import type { RouteErrorStatus } from './openapi-example-manifest';
import { SUCCESS_MESSAGES_BUDGET_LITE_STOCK } from './openapi-example-messages-budget-lite-stock';
import { SUCCESS_MESSAGES_BRV2 } from './openapi-example-messages-brv2';
import { ROUTE_ERROR_CODES_BRV2_PARTS } from './openapi-example-route-codes-brv2';
import { ROUTE_ERROR_CODES_BUDGET_LITE_STOCK } from './openapi-example-route-codes-budget-lite-stock';
import { SUCCESS_MESSAGES_REDESIGN_W6 } from './openapi-example-messages-redesign-w6';
import { SUCCESS_MESSAGES_W4_C_NEED } from './openapi-example-messages-w4-c-need';
import { SUCCESS_MESSAGES_W4_C_VIEW } from './openapi-example-messages-w4-c-view';
import { ROUTE_ERROR_CODES_REDESIGN_W6 } from './openapi-example-route-codes-redesign-w6';
import { SUCCESS_MESSAGES_INVOICE_TASK } from './openapi-example-messages-invoice-task';
import { ROUTE_ERROR_CODES_INVOICE_TASK } from './openapi-example-route-codes-invoice-task';

/** Success messages across redesign waves (W4, W6L). */
export const SUCCESS_MESSAGES_REDESIGN: Readonly<Record<string, string>> = {
  ...SUCCESS_MESSAGES_W4_C_NEED,
  ...SUCCESS_MESSAGES_W4_C_VIEW,
  ...SUCCESS_MESSAGES_REDESIGN_W6,
  ...SUCCESS_MESSAGES_BUDGET_LITE_STOCK,
  ...SUCCESS_MESSAGES_BRV2,
  ...SUCCESS_MESSAGES_INVOICE_TASK,
};

/** Route error code parts across redesign waves (W6L) and the stock routes of budget-lite (the manifest has no room left under 400 lines). */
export const ROUTE_ERROR_CODES_REDESIGN_PARTS: readonly Readonly<
  Record<string, Partial<Record<RouteErrorStatus, readonly string[]>>>
>[] = [
  ROUTE_ERROR_CODES_REDESIGN_W6,
  ROUTE_ERROR_CODES_BUDGET_LITE_STOCK,
  ...ROUTE_ERROR_CODES_BRV2_PARTS,
  ROUTE_ERROR_CODES_INVOICE_TASK,
];
