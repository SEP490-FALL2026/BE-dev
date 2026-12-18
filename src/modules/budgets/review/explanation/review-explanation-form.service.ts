import { Injectable } from '@nestjs/common';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import type { ProposalFormLines } from '../../budget/budget.dto';
import { AskFormService } from '../../proposal/ask-form.service';
import { BudgetReviewNeedsFormInvalidError } from '../budget-review.errors';

@Injectable()
export class ReviewExplanationFormService {
  constructor(private readonly forms: AskFormService) {}

  async check(
    actor: AuthenticatedPrincipal,
    input: { attachmentId?: string | undefined; amountMinor: bigint; lineId: string },
  ): Promise<ProposalFormLines | null> {
    if (input.amountMinor === 0n) return null;
    if (!input.attachmentId) {
      throw new BudgetReviewNeedsFormInvalidError({ problems: [{ kind: 'FORM_REQUIRED' }], truncated: false });
    }
    const result = await this.forms.checkReviewExplanation(actor, input.attachmentId, input.amountMinor, input.lineId);
    if (!result.ok) {
      throw new BudgetReviewNeedsFormInvalidError({ problems: result.problems, truncated: result.truncated });
    }
    return result.formLines;
  }
}
