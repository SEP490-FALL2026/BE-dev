import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { describeForOperator, traceForOperator } from '../../../../infrastructure/observability/operator-error';
import { PurchaseInvoiceConfirmOverdueService } from './purchase-invoice-confirm-overdue.service';

const FIRST_SWEEP_AFTER_MS = 5 * 60 * 1000;
const SWEEP_EVERY_MS = 60 * 60 * 1000;

@Injectable()
export class PurchaseInvoiceConfirmOverdueJob implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(PurchaseInvoiceConfirmOverdueJob.name);
  private timer: NodeJS.Timeout | null = null;
  private running: Promise<void> | null = null;
  private stopped = false;

  constructor(private readonly overdue: PurchaseInvoiceConfirmOverdueService) {}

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
      const { told, failed } = await this.overdue.sweep();
      if (told > 0 || failed > 0) {
        this.logger.log(`Purchase invoice confirm-overdue sweep finished: told=${told} failed=${failed}`);
      }
    } catch (error) {
      this.logger.error(
        `Purchase invoice confirm-overdue sweep failed: ${describeForOperator(error)}`,
        traceForOperator(error),
      );
    } finally {
      this.schedule(SWEEP_EVERY_MS);
    }
  }
}
