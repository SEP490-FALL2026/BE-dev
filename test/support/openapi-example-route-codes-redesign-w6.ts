import type { RouteErrorStatus } from './openapi-example-manifest';

/** Route-specific error codes for Wave 6L operations. */
export const ROUTE_ERROR_CODES_REDESIGN_W6: Readonly<
  Record<string, Partial<Record<RouteErrorStatus, readonly string[]>>>
> = {
  policyDocumentGet: { '404': ['POLICY.NOT_FOUND', 'POLICY.VERSION_NOT_FOUND'], '409': ['POLICY.NOT_PUBLISHED'] },
  personalDataExport: { '429': ['PERSONAL_DATA.RATE_LIMITED'] },
};
