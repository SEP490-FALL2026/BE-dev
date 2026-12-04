import type { RouteErrorStatus } from './openapi-example-manifest';

export const ROUTE_ERROR_CODES_INVOICE_TASK: Readonly<
  Record<string, Partial<Record<RouteErrorStatus, readonly string[]>>>
> = {
  invoiceTaskGet: {
    '404': ['INVOICE_TASK.NOT_FOUND'],
  },
};
