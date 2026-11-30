import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database/database.module';
import { GhostSeatDecisionFactsRepo } from './ghost-seat/ghost-seat-decision-facts.repo';
import { OptimizationDecisionFactsApi } from './public/optimization-decision-facts.api';

@Module({
  imports: [DatabaseModule],
  providers: [GhostSeatDecisionFactsRepo, OptimizationDecisionFactsApi],
  exports: [OptimizationDecisionFactsApi],
})
export class OptimizationDecisionFactsFacadeModule {}
