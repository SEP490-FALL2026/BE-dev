import type { ConfigService } from '@nestjs/config';
import type { EnvironmentVariables } from '../infrastructure/config/env-schema';
import type { FinanceApi, NonWorkingDatesReader } from '../modules/finance/public/finance.api';
import type { OperatingParametersApi } from '../modules/operating-parameters/public/operating-parameters.api';
import { ExchangeRateSyncTimer } from './exchange-rate-sync.timer';

describe('ExchangeRateSyncTimer', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('wires OperatingParametersApi.getNonWorkingDates and schedules retries at 10/20/40/80/160 minutes when daily sync rejects', async () => {
    // 10:30 UTC = 17:30 VN, so the next 17:00 VN daily schedule is >23h away and won't overlap retry assertions.
    jest.useFakeTimers({ now: new Date('2026-12-02T10:30:00Z') });
    const callTimes: number[] = [];
    let capturedReader: NonWorkingDatesReader | undefined;
    const finance = {
      syncDailyAndBackfill: jest.fn((reader?: NonWorkingDatesReader) => {
        capturedReader = reader;
        callTimes.push(Date.now());
        return Promise.reject(new Error('VCB unavailable'));
      }),
      cancelExchangeRateSync: jest.fn(),
    } as unknown as FinanceApi;
    const getNonWorkingDates = jest.fn(() => Promise.resolve(new Set(['2026-11-27'])));
    const operatingParameters = { getNonWorkingDates } as unknown as OperatingParametersApi;
    const config = {
      get: jest.fn(() => true),
    } as unknown as ConfigService<EnvironmentVariables, true>;

    const timer = new ExchangeRateSyncTimer(finance, operatingParameters, config);
    timer.onApplicationBootstrap();

    // Boot trigger after 1 minute
    await jest.advanceTimersByTimeAsync(60_000);
    expect(callTimes).toHaveLength(1);
    expect(capturedReader).toBeDefined();
    await expect(capturedReader!('2026-11-22', '2026-12-01')).resolves.toEqual(new Set(['2026-11-27']));
    expect(getNonWorkingDates).toHaveBeenCalledWith('2026-11-22', '2026-12-01');

    // 5 retries: 10, 20, 40, 80, 160 minutes
    for (const minutes of [10, 20, 40, 80, 160]) {
      await jest.advanceTimersByTimeAsync(minutes * 60_000);
    }
    expect(callTimes).toHaveLength(6);

    const deltasMin = callTimes.slice(1).map((t, i) => (t - callTimes[i]) / 60_000);
    expect(deltasMin).toEqual([10, 20, 40, 80, 160]);

    // No 6th retry after 160 minutes
    await jest.advanceTimersByTimeAsync(320 * 60_000);
    expect(callTimes).toHaveLength(6);

    await timer.onModuleDestroy();
  });

  it('calls FinanceApi.cancelExchangeRateSync before awaiting active sync on shutdown (R2-I1)', async () => {
    jest.useFakeTimers({ now: new Date('2026-12-02T10:30:00Z') });
    let resolveActive!: () => void;
    const events: string[] = [];
    const syncDailyAndBackfill = jest.fn(
      () =>
        new Promise<{ recorded: number; skipped: number }>((resolve) => {
          resolveActive = () => {
            events.push('active-resolved');
            resolve({ recorded: 1, skipped: 0 });
          };
        }),
    );
    const cancelExchangeRateSync = jest.fn(() => {
      events.push('cancel-called');
      resolveActive();
    });
    const finance = {
      syncDailyAndBackfill,
      cancelExchangeRateSync,
    } as unknown as FinanceApi;
    const operatingParameters = {
      getNonWorkingDates: jest.fn(() => Promise.resolve(new Set())),
    } as unknown as OperatingParametersApi;
    const config = { get: jest.fn(() => true) } as unknown as ConfigService<EnvironmentVariables, true>;

    const timer = new ExchangeRateSyncTimer(finance, operatingParameters, config);
    timer.onApplicationBootstrap();

    await jest.advanceTimersByTimeAsync(60_000);
    expect(syncDailyAndBackfill).toHaveBeenCalledTimes(1);

    await timer.onModuleDestroy();
    expect(cancelExchangeRateSync).toHaveBeenCalledTimes(1);
    expect(events).toEqual(['cancel-called', 'active-resolved']);
  });
});
