import { API_COVERAGE_WAVE2 } from './api-coverage-manifest-wave2';
import { API_COVERAGE_WAVE3_TECH } from './api-coverage-manifest-wave3-tech';
import { API_COVERAGE_W4_C_SUBMIT } from './api-coverage-manifest-w4-c-submit';
import { API_COVERAGE_W4_C_WITHDRAW } from './api-coverage-manifest-w4-c-withdraw';

/**
 * The exported operations of the purchases of a department and what comes of an invoice that differs (`PI-1`, `PI-2`, `RC-1`), a part of
 * `API_COVERAGE_MANIFEST` kept in a file of its own so the manifest stays under the size of a support file. Add entries and HTTP tests together.
 */
export const API_COVERAGE_PURCHASE: readonly string[] = [
  ...API_COVERAGE_WAVE2,
  ...API_COVERAGE_WAVE3_TECH,
  ...API_COVERAGE_W4_C_SUBMIT,
  ...API_COVERAGE_W4_C_WITHDRAW,
  'POST /api/v1/purchase-invoices/request/preview',
  'POST /api/v1/purchase-invoices/request',
  'POST /api/v1/purchase-invoices/subscription/preview',
  'POST /api/v1/purchase-invoices/subscription',
  'POST /api/v1/purchase-invoices/seat-purchase/preview',
  'POST /api/v1/purchase-invoices/seat-purchase',
  'POST /api/v1/purchase-invoices/license-lot/preview',
  'POST /api/v1/purchase-invoices/license-lot',
  'POST /api/v1/purchase-invoices/{id}/resubmission',
  'GET /api/v1/purchase-invoices',
  'GET /api/v1/purchase-invoices/missing-periods',
  'GET /api/v1/purchase-invoices/{id}',
  'GET /api/v1/purchase-invoices/{id}/reconciliation',
  'POST /api/v1/purchase-invoices/{id}/confirmation-challenges',
  'POST /api/v1/purchase-invoices/{id}/confirmation',
  'PATCH /api/v1/purchase-invoices/{id}/tax-split',
  'POST /api/v1/purchase-invoices/{id}/return',
  'GET /api/v1/invoice-discrepancies',
  'GET /api/v1/invoice-discrepancies/{id}',
  'POST /api/v1/invoice-discrepancies/{id}/closure',
  'GET /api/v1/invoice-tasks',
  'GET /api/v1/invoice-tasks/{id}',
];
