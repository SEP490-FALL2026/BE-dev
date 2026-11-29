import type { RouteErrorStatus } from './openapi-example-manifest';

/** Error codes for the ticket submission route added in W4 C-SUBMIT. */
export const ROUTE_ERROR_CODES_W4_C_SUBMIT: Readonly<
  Record<string, Partial<Record<RouteErrorStatus, readonly string[]>>>
> = {
  requestTicketSubmit: {
    '403': ['ACCESS_REQUEST.SUPER_ADMIN_CANNOT_REQUEST'],
    '409': ['ACCESS_REQUEST.NO_DEPARTMENT', 'EMPLOYEE.NOT_STARTED', 'FINANCE.SETUP_INCOMPLETE'],
    '422': ['REQUEST_PARTY.INELIGIBLE', 'REQUEST_TICKET.ITEMS_REFUSED', 'REQUEST_TICKET.TOO_MANY_ITEMS'],
  },
};
