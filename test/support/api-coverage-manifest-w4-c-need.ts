import { API_COVERAGE_W4_C_SPEND } from './api-coverage-manifest-w4-c-spend';

/** HTTP operations added by C-NEED and C-SPEND. */
export const API_COVERAGE_W4_C_NEED: readonly string[] = [
  ...API_COVERAGE_W4_C_SPEND,
  'POST /api/v1/request-tickets/{id}/need-decisions',
];
