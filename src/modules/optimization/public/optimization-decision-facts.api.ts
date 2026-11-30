import { Injectable } from '@nestjs/common';
import { GhostSeatDecisionFactsRepo } from '../ghost-seat/ghost-seat-decision-facts.repo';

@Injectable()
export class OptimizationDecisionFactsApi {
  constructor(private readonly recommendations: GhostSeatDecisionFactsRepo) {}

  unusedSeatsAwaitingDecision(organizationId: string, employeeIds: readonly string[]) {
    return this.recommendations.unusedSeatsAwaitingDecision(organizationId, employeeIds);
  }
}
