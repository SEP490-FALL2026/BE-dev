import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { describeForOperator, traceForOperator } from '../../../../infrastructure/observability/operator-error';
import { GhostSeatRevocationOverdueService } from './ghost-seat-revocation-overdue.service';

const INITIAL_DELAY_MS = 5 * 60 * 1000;
const INTERVAL_MS = 60 * 60 * 1000;

@Injectable()
export class GhostSeatRevocationOverdueJob implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(GhostSeatRevocationOverdueJob.name);
  private timer?: NodeJS.Timeout;
  private running?: Promise<void>;
  private stopped = false;

  constructor(private readonly overdue: GhostSeatRevocationOverdueService) {}

  onApplicationBootstrap(): void {
    this.stopped = false;
    this.schedule(INITIAL_DELAY_MS);
  }

  async onModuleDestroy(): Promise<void> {
    this.stopped = true;
    if (this.timer) clearTimeout(this.timer);
    await this.running;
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
      await this.overdue.noticeOverdue();
    } catch (error) {
      this.logger.error(`Ghost seat revocation sweep failed: ${describeForOperator(error)}`, traceForOperator(error));
    } finally {
      this.schedule(INTERVAL_MS);
    }
  }
}
