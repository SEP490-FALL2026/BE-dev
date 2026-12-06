import { Injectable } from '@nestjs/common';
import { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import { StockIdleTaskRepo, type NewStockIdleTask } from '../stock-idle-task/stock-idle-task.repo';

export type LocalDemoStockIdleTask = Omit<NewStockIdleTask, 'organizationId' | 'createdAt'>;

/**
 * Local-only opening of a stock idle task for the demo seed CLI, declared only in `BudgetsLocalSeedFacadeModule` and loaded by the seed graph: the
 * tasks are opened by the hourly pass of the API, which a seed cannot wait for, and the dataset needs one past its due day. It writes with the
 * statement of the pass (no second open task for a subject) and sends no notice.
 */
@Injectable()
export class LocalDemoStockIdleTaskApi {
  constructor(
    private readonly tasks: StockIdleTaskRepo,
    private readonly runner: TransactionRunner,
  ) {}

  /** Whether a task was written; false when the subject has an open one or one of the month. */
  async open(organizationId: string, task: LocalDemoStockIdleTask): Promise<boolean> {
    const id = await this.runner.run((tx) =>
      this.tasks.insertIfNone(tx, { ...task, organizationId, createdAt: new Date() }),
    );

    return id !== null;
  }
}
