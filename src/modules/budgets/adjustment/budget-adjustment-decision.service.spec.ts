import { toBudgetAdjustmentApiException } from './budget-adjustment.http-errors';
import { BudgetAdjustmentDecisionService } from './budget-adjustment-decision.service';

describe('the decision of an adjustment is retired (budget-review-v2, AC-7)', () => {
  it('answers every call 409 BUDGET_ADJUSTMENT.DECISION_RETIRED, reading and writing nothing', async () => {
    const error = await new BudgetAdjustmentDecisionService().decide().then(
      () => Promise.reject(new Error('expected a refusal')),
      (thrown: unknown) => thrown,
    );
    const answer = toBudgetAdjustmentApiException(error) as {
      getStatus: () => number;
      getResponse: () => { code: string };
    };

    expect(answer.getStatus()).toBe(409);
    expect(answer.getResponse().code).toBe('BUDGET_ADJUSTMENT.DECISION_RETIRED');
  });
});
