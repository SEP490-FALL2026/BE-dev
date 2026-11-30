import type { CrossCheckResult } from './policy-cross-check.types';

export class PolicyCrossCheckUnconfirmedError extends Error {
  constructor(readonly mismatches: readonly CrossCheckResult[]) {
    super('Cross-check mismatches must be confirmed before approval.');
    this.name = 'PolicyCrossCheckUnconfirmedError';
  }
}
