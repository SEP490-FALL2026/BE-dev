import type { RouteErrorStatus } from './openapi-example-manifest';

/** Route-specific error codes for Wave 6L operations. */
export const ROUTE_ERROR_CODES_REDESIGN_W6: Readonly<
  Record<string, Partial<Record<RouteErrorStatus, readonly string[]>>>
> = {};
