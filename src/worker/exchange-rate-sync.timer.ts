import { Injectable, Logger, type OnApplicationBootstrap, type OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { EnvironmentVariables } from '../infrastructure/config/env-schema';
import { describeForOperator } from '../infrastructure/observability/operator-error';
import { FinanceApi } from '../modules/finance/public/finance.api';
import { OperatingParametersApi } from '../modules/operating-parameters/public/operating-parameters.api';

const BOOT_DELAY_MS = 60_000;
const RETRY_DELAYS_MS = [10, 20, 40, 80, 160].map((m) => m * 60_000);
const VN_OFFSET_MS = 7 * 3_600_000;
const DAILY_TARGET_HOUR_VN = 17;

export function nextDailySyncDelayMs(now: Date): number {
  const vnNowMs = now.getTime() + VN_OFFSET_MS;
  const vnDate = new Date(vnNowMs);
  const target = Date.UTC(
    vnDate.getUTCFullYear(),
    vnDate.getUTCMonth(),
    vnDate.getUTCDate(),
    DAILY_TARGET_HOUR_VN,
    0,
    0,
    0,
  );
  const nextTargetMs = target > vnNowMs ? target : target + 86_400_000;
  return Math.max(1_000, nextTargetMs - vnNowMs);
}

/**
 * In-process timer for Vietcombank daily exchange-rate sync (SPEC §10.1):
 * runs at boot + 1 min and daily at 17:00 VN, retrying with 10/20/40/80/160 min backoff on error.
 */
@Injectable()
export class ExchangeRateSyncTimer implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(ExchangeRateSyncTimer.name);
  private bootTimer?: NodeJS.Timeout;
  private dailyTimer?: NodeJS.Timeout;
  private retryTimer?: NodeJS.Timeout;
  private active?: Promise<void>;
  private destroyed = false;

  constructor(
    private readonly finance: FinanceApi,
    private readonly operatingParameters: OperatingParametersApi,
    private readonly config: ConfigService<EnvironmentVariables, true>,
  ) {}

  onApplicationBootstrap(): void {
    if (!this.config.get('EXCHANGE_RATE_SYNC_ENABLED', { infer: true })) return;
    this.bootTimer = setTimeout(() => this.trigger(0), BOOT_DELAY_MS);
    this.scheduleDaily();
  }

  async onModuleDestroy(): Promise<void> {
    this.destroyed = true;
    clearTimeout(this.bootTimer);
    clearTimeout(this.dailyTimer);
    clearTimeout(this.retryTimer);
    this.finance.cancelExchangeRateSync();
    await this.active;
  }

  private scheduleDaily(): void {
    if (this.destroyed) return;
    this.dailyTimer = setTimeout(() => {
      this.scheduleDaily();
      this.trigger(0);
    }, nextDailySyncDelayMs(new Date()));
  }

  private trigger(attempt: number): void {
    if (this.destroyed || this.active) return;
    this.active = this.finance
      .syncDailyAndBackfill((from, to) => this.operatingParameters.getNonWorkingDates(from, to))
      .then(() => undefined)
      .catch((error: unknown) => {
        this.logger.error(`Exchange rate sync failed: ${describeForOperator(error)}`);
        const delay = RETRY_DELAYS_MS[attempt];
        if (!this.destroyed && delay !== undefined) {
          this.retryTimer = setTimeout(() => this.trigger(attempt + 1), delay);
        }
      })
      .finally(() => {
        this.active = undefined;
      });
  }
}
