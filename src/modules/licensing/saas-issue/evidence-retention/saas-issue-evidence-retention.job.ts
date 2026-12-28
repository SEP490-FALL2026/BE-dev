import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { describeForOperator, traceForOperator } from '../../../../infrastructure/observability/operator-error';
import { SaasIssueEvidenceRetentionService } from './saas-issue-evidence-retention.service';

const FIRST_SWEEP_AFTER_MS = 5 * 60 * 1000;
const SWEEP_EVERY_MS = 60 * 60 * 1000;

@Injectable()
export class SaasIssueEvidenceRetentionJob implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(SaasIssueEvidenceRetentionJob.name);
  private timer: NodeJS.Timeout | undefined;
  private running: Promise<void> | undefined;
  private stopped = false;

  constructor(private readonly retention: SaasIssueEvidenceRetentionService) {}

  onApplicationBootstrap(): void {
    this.stopped = false;
    this.schedule(FIRST_SWEEP_AFTER_MS);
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
      const done = await this.retention.sweep(new Date());
      if (done.deleted > 0) {
        this.logger.log(`Expired ${done.deleted} SaaS issue evidence file(s)`);
      }
    } catch (error) {
      this.logger.error(`SaaS issue evidence retention failed: ${describeForOperator(error)}`, traceForOperator(error));
    } finally {
      this.schedule(SWEEP_EVERY_MS);
    }
  }
}
