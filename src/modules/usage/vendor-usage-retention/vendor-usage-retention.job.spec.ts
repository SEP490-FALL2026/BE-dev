import { Logger } from '@nestjs/common';
import { UsageModule } from '../usage.module';
import { VendorUsageRetentionSweeper } from './vendor-usage-retention.job';
import type { VendorUsageRetentionService } from './vendor-usage-retention.service';

describe('vendor usage retention job', () => {
  const purge = jest.fn();
  let job: VendorUsageRetentionSweeper;

  beforeEach(() => {
    jest.useFakeTimers();
    purge.mockReset().mockResolvedValue({ activityDays: 0, importRows: 0 });
    job = new VendorUsageRetentionSweeper({ purge } as unknown as VendorUsageRetentionService);
  });

  afterEach(async () => {
    await job.onModuleDestroy();
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('is registered as a provider in UsageModule', () => {
    const providers = Reflect.getMetadata('providers', UsageModule) as unknown[];
    expect(providers).toContain(VendorUsageRetentionSweeper);
  });

  it('waits five minutes, runs hourly and stops on shutdown', async () => {
    job.onApplicationBootstrap();
    await jest.advanceTimersByTimeAsync(5 * 60 * 1000 - 1);
    expect(purge).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(1);
    expect(purge).toHaveBeenCalledTimes(1);
    await jest.advanceTimersByTimeAsync(60 * 60 * 1000);
    expect(purge).toHaveBeenCalledTimes(2);
    await job.onModuleDestroy();
    await jest.advanceTimersByTimeAsync(60 * 60 * 1000);
    expect(purge).toHaveBeenCalledTimes(2);
  });

  it('logs a sanitized failure and retries at the next hour', async () => {
    const error = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    purge.mockRejectedValueOnce(new Error('secret vendor usage payload'));
    job.onApplicationBootstrap();
    await jest.advanceTimersByTimeAsync(5 * 60 * 1000);
    expect(error).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(error.mock.calls)).not.toContain('secret vendor usage payload');
    await jest.advanceTimersByTimeAsync(60 * 60 * 1000);
    expect(purge).toHaveBeenCalledTimes(2);
  });
});
