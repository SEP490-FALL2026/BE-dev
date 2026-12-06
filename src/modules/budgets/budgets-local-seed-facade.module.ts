import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database/database.module';
import { CycleRepo } from './cycle/cycle.repo';
import { LocalDemoBudgetCycleApi } from './public/local-demo-budget-cycle.api';
import { LocalDemoStockIdleTaskApi } from './public/local-demo-stock-idle-task.api';
import { StockIdleTaskRepo } from './stock-idle-task/stock-idle-task.repo';

/**
 * The budget cycle window of the demo seed command: adjusts and restores `submissionDeadline` during seeding.
 * Only loaded in the seed CLI graph; never imported by the API, worker, or another command.
 */
@Module({
  imports: [DatabaseModule],
  providers: [CycleRepo, LocalDemoBudgetCycleApi, StockIdleTaskRepo, LocalDemoStockIdleTaskApi],
  exports: [LocalDemoBudgetCycleApi, LocalDemoStockIdleTaskApi],
})
export class BudgetsLocalSeedFacadeModule {}
