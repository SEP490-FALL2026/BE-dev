import type { RouteErrorStatus } from './openapi-example-manifest';

export const ROUTE_ERROR_CODES_W4_C_SPEND: Readonly<
  Record<string, Partial<Record<RouteErrorStatus, readonly string[]>>>
> = {
  requestTicketSpendDecide: {
    '404': ['REQUEST_TICKET.NOT_FOUND'],
    '409': ['POLICY.VERSION_CHANGED', 'POLICY.NOT_IN_FORCE'],
    '422': ['POLICY.CHECKLIST_INCOMPLETE', 'POLICY.CHECKLIST_HAS_NO'],
  },
};
