import { API_COVERAGE_REDESIGN_W6 } from './api-coverage-manifest-redesign-w6';
import { API_COVERAGE_W4_C_NEED } from './api-coverage-manifest-w4-c-need';
import { API_COVERAGE_W4_C_VIEW } from './api-coverage-manifest-w4-c-view';

/** HTTP operations added across redesign waves (W4, W6L). */
export const API_COVERAGE_REDESIGN: readonly string[] = [
  ...API_COVERAGE_W4_C_NEED,
  ...API_COVERAGE_W4_C_VIEW,
  ...API_COVERAGE_REDESIGN_W6,
];
