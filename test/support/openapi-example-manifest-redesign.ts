import type { RouteErrorStatus } from './openapi-example-manifest';
import { SUCCESS_MESSAGES_REDESIGN_W6 } from './openapi-example-messages-redesign-w6';
import { SUCCESS_MESSAGES_W4_C_NEED } from './openapi-example-messages-w4-c-need';
import { SUCCESS_MESSAGES_W4_C_VIEW } from './openapi-example-messages-w4-c-view';
import { ROUTE_ERROR_CODES_REDESIGN_W6 } from './openapi-example-route-codes-redesign-w6';

/** Success messages across redesign waves (W4, W6L). */
export const SUCCESS_MESSAGES_REDESIGN: Readonly<Record<string, string>> = {
  ...SUCCESS_MESSAGES_W4_C_NEED,
  ...SUCCESS_MESSAGES_W4_C_VIEW,
  ...SUCCESS_MESSAGES_REDESIGN_W6,
};

/** Route error code parts across redesign waves (W6L). */
export const ROUTE_ERROR_CODES_REDESIGN_PARTS: readonly Readonly<
  Record<string, Partial<Record<RouteErrorStatus, readonly string[]>>>
>[] = [ROUTE_ERROR_CODES_REDESIGN_W6];
