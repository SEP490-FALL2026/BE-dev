import { Injectable } from '@nestjs/common';
import { BudgetAdjustmentDecisionRetiredError } from './budget-adjustment.errors';

/**
 * The spending approver no longer decides adjustments (budget-review-v2): Finance makes a transfer at once and the approver is only told. The route stays, deprecated, so that a
 * client that still calls it is told why; an adjustment left pending by the old flow stays as it is.
 */
@Injectable()
export class BudgetAdjustmentDecisionService {
  /** Throws BudgetAdjustmentDecisionRetiredError. */
  decide(): Promise<never> {
    return Promise.reject(new BudgetAdjustmentDecisionRetiredError());
  }
}
