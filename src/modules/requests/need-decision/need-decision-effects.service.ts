import { Injectable } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { AccessRequestRepo } from '../access-request/access-request.repo';
import type { AccessRequestRecord } from '../access-request/access-request.types';
import type { NeedDecisionOutcome } from '../access-request/need-decision.policy';
import { RequestOutcomeService } from '../outcome/request-outcome.service';
import { RenewalApplyService } from '../renewal-apply/renewal-apply.service';

/**
 * What follows a decision of the need step in the same transaction (`US-05-04`): a refusal ends the request
 * for the person it was for, a renewal approved in full is applied, and a request that costs money goes to the spend entry.
 * Returns the request as it stands once all that is written.
 */
@Injectable()
export class NeedDecisionEffects {
  constructor(
    private readonly repo: AccessRequestRepo,
    private readonly renewals: RenewalApplyService,
    private readonly outcomes: RequestOutcomeService,
  ) {}

  async follow(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    request: AccessRequestRecord,
    outcome: NeedDecisionOutcome,
    decidedAt: Date,
  ): Promise<AccessRequestRecord> {
    const { approved, returned, requestState } = outcome;
    // A refusal ends the request for the person it was for, without a grant; a return ends nothing: the sender adds what is missing and sends it again.
    if (!approved && !returned) await this.outcomes.ended(tx, request, request.beneficiaryEmployeeIds, decidedAt);

    // A renewal approved in full is extended by the IT Admin (`BR-MF1-08d`): its task is opened here, in the transaction of the decision.
    if (approved && request.type === 'RENEWAL' && requestState === 'AWAITING_EXECUTION') {
      await this.renewals.requestExtension(tx, actor, request, decidedAt);
    }

    return this.reread(tx, request.id);
  }

  private async reread(tx: DbTx, requestId: string): Promise<AccessRequestRecord> {
    const found = await this.repo.findById(requestId, tx);
    if (!found) throw new Error(`The request ${requestId} was not found after it was decided.`);

    return found;
  }
}
