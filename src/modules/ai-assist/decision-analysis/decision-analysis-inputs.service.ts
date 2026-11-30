import { Injectable } from '@nestjs/common';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { AnalysisFactsService } from './facts/analysis-facts.service';

@Injectable()
export class DecisionAnalysisInputsService {
  constructor(private readonly facts: AnalysisFactsService) {}

  collect(actor: AuthenticatedPrincipal, requestIds: readonly string[]) {
    return this.facts.collect(actor, requestIds);
  }
}
