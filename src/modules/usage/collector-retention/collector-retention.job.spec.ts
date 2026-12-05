import { Logger } from '@nestjs/common';
import { CollectorRetentionSweeper } from './collector-retention.job';
import type { CollectorRetentionService } from './collector-retention.service';

describe('collector retention job', () => {
  const purge = jest.fn();
  let job: CollectorRetentionSweeper;

  beforeEach(() => {
    jest.useFakeTimers();
    purge.mockReset().mockResolvedValue({ aiUsageDays: 0, toolStatusSnapshots: 0, intakeRejections: 0 });
    job = new CollectorRetentionSweeper({ purge } as unknown as CollectorRetentionService);
  });

  afterEach(async () => {
    await job.onModuleDestroy();
    jest.restoreAllMocks();
    jest.useRealTimers();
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
    purge.mockRejectedValueOnce(new Error('secret collector payload'));
    job.onApplicationBootstrap();
    await jest.advanceTimersByTimeAsync(5 * 60 * 1000);
    expect(error).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(error.mock.calls)).not.toContain('secret collector payload');
    await jest.advanceTimersByTimeAsync(60 * 60 * 1000);
    expect(purge).toHaveBeenCalledTimes(2);
  });
});
