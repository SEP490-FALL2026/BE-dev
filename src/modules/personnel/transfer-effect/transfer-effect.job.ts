import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { describeForOperator, traceForOperator } from '../../../infrastructure/observability/operator-error';
import { TransferRevocationService } from './transfer-revocation.service';

/** The first sweep waits, so a short-lived process (a test, a command) never starts one. */
const FIRST_SWEEP_AFTER_MS = 5 * 60 * 1000;
const SWEEP_EVERY_MS = 60 * 60 * 1000;

/**
 * Once an hour sweeps effective, unclosed transfers to open revocations for old rights and close transfers when no old right remains.
 * Each transfer runs in its own transaction locking employee then transfer. The timer never keeps the process alive.
 */
@Injectable()
export class TransferEffectSweeper implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(TransferEffectSweeper.name);
  private timer: NodeJS.Timeout | undefined;
  private running: Promise<void> | undefined;
  private stopped = false;

  constructor(private readonly revocation: TransferRevocationService) {}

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
      await this.run('Transfer rights revocation', async () => {
        const pass = await this.revocation.sweep();
        if (pass.rights > 0)
          this.logger.log(
            `Opened the revocation of ${pass.rights} right(s) of ${pass.transfers} effective transfer(s)`,
          );
        if (pass.closed > 0) this.logger.log(`Closed ${pass.closed} transfer(s) with nothing left to take back`);
      });
    } finally {
      this.schedule(SWEEP_EVERY_MS);
    }
  }

  /** Runs one of the works of the pass; a failure only logs, so the next work and the next pass still run. */
  private async run(name: string, work: () => Promise<void>): Promise<void> {
    try {
      await work();
    } catch (error) {
      this.logger.error(`${name} failed: ${describeForOperator(error)}`, traceForOperator(error));
    }
  }
}
