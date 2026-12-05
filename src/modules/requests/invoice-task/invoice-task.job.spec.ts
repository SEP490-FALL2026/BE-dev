import { Logger } from '@nestjs/common';
import { InvoiceTaskJob } from './invoice-task.job';
import type { InvoiceTaskSweepService } from './invoice-task-sweep.service';

describe('InvoiceTaskJob', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('schedules first sweep after 5 minutes, logs errors, and keeps scheduling hourly', async () => {
    const errorSpy = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const sweeper = {
      sweep: jest
        .fn()
        .mockRejectedValueOnce(new Error('boom'))
        .mockResolvedValueOnce({ opened: 1, closed: 0, reopened: 0, told: 1 }),
    };
    const job = new InvoiceTaskJob(sweeper as unknown as InvoiceTaskSweepService);

    job.onApplicationBootstrap();
    expect(sweeper.sweep).not.toHaveBeenCalled();

    // First sweep at 5 minutes fails, is logged, and schedules next sweep in 60 minutes.
    await jest.advanceTimersByTimeAsync(5 * 60 * 1000);
    expect(sweeper.sweep).toHaveBeenCalledTimes(1);
    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining('Invoice task sweep failed'), expect.anything());

    // Next sweep runs 60 minutes later.
    await jest.advanceTimersByTimeAsync(60 * 60 * 1000);
    expect(sweeper.sweep).toHaveBeenCalledTimes(2);

    await job.onModuleDestroy();
  });
});
