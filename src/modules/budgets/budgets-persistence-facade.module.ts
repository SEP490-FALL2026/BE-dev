import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database/database.module';
import { BudgetFactsRepo } from './budget/budget-facts.repo';
import { BudgetYearLockRepo } from './budget/budget-year-lock.repo';
import { CommitmentRepo } from './budget/commitment.repo';
import { InvoiceRepo } from './budget/invoice.repo';
import { SharedPoolLineRepo } from './shared-pool-line/shared-pool-line.repo';

/** Budget repositories shared by reads and the local seat-month writer. */
@Module({
  imports: [DatabaseModule],
  providers: [BudgetFactsRepo, BudgetYearLockRepo, CommitmentRepo, InvoiceRepo, SharedPoolLineRepo],
  exports: [BudgetFactsRepo, BudgetYearLockRepo, CommitmentRepo, InvoiceRepo, SharedPoolLineRepo],
})
export class BudgetsPersistenceFacadeModule {}
