import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { describeForOperator, traceForOperator } from '../../../infrastructure/observability/operator-error';
import { InvoiceTaskSweepService } from './invoice-task-sweep.service';

const FIRST_SWEEP_AFTER_MS = 5 * 60 * 1000;
const SWEEP_EVERY_MS = 60 * 60 * 1000;

@Injectable()
export class InvoiceTaskJob implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(InvoiceTaskJob.name);
  private timer: NodeJS.Timeout | null = null;
  private running: Promise<void> | null = null;
  private stopped = false;

  constructor(private readonly sweeper: InvoiceTaskSweepService) {}

  onApplicationBootstrap(): void {
    this.schedule(FIRST_SWEEP_AFTER_MS);
  }

  async onModuleDestroy(): Promise<void> {
    this.stopped = true;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    if (this.running) await this.running;
  }

  private schedule(delayMs: number): void {
    if (this.stopped) return;
    this.timer = setTimeout(() => {
      this.running = this.sweep();
    }, delayMs);
    this.timer.unref();
  }

  private async sweep(): Promise<void> {
    try {
      const { opened, closed, reopened, told } = await this.sweeper.sweep();
      if (opened > 0 || closed > 0 || reopened > 0 || told > 0) {
        this.logger.log(
          `Invoice task sweep finished: opened=${opened} closed=${closed} reopened=${reopened} told=${told}`,
        );
      }
    } catch (error) {
      this.logger.error(`Invoice task sweep failed: ${describeForOperator(error)}`, traceForOperator(error));
    } finally {
      this.schedule(SWEEP_EVERY_MS);
    }
  }
}
