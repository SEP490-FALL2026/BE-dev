import { Logger } from '@nestjs/common';
import { DataImportModule } from '../../data-import.module';
import { EmployeeImportRetentionSweeper } from './employee-import-retention.job';
import type { EmployeeImportRetentionService } from './employee-import-retention.service';

describe('employee import retention job', () => {
  const purge = jest.fn();
  let job: EmployeeImportRetentionSweeper;

  beforeEach(() => {
    jest.useFakeTimers();
    purge.mockReset().mockResolvedValue({ rows: 0 });
    job = new EmployeeImportRetentionSweeper({ purge } as unknown as EmployeeImportRetentionService);
  });

  afterEach(async () => {
    await job.onModuleDestroy();
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('is registered as a provider in DataImportModule', () => {
    const providers = Reflect.getMetadata('providers', DataImportModule) as unknown[];
    expect(providers).toContain(EmployeeImportRetentionSweeper);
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
    purge.mockRejectedValueOnce(new Error('secret employee import payload'));
    job.onApplicationBootstrap();
    await jest.advanceTimersByTimeAsync(5 * 60 * 1000);
    expect(error).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(error.mock.calls)).not.toContain('secret employee import payload');
    await jest.advanceTimersByTimeAsync(60 * 60 * 1000);
    expect(purge).toHaveBeenCalledTimes(2);
  });
});
