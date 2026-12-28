import { GhostSeatRevocationOverdueJob } from './ghost-seat-revocation-overdue.job';
import type { GhostSeatRevocationOverdueService } from './ghost-seat-revocation-overdue.service';

describe('GhostSeatRevocationOverdueJob', () => {
  afterEach(() => jest.useRealTimers());

  it('starts after five minutes, schedules the next sweep only after the current one settles, and stops on shutdown', async () => {
    jest.useFakeTimers();
    let finish: (count: number) => void = () => undefined;
    const first = new Promise<number>((resolve) => {
      finish = resolve;
    });
    const noticeOverdue = jest.fn().mockReturnValueOnce(first).mockResolvedValue(0);
    const job = new GhostSeatRevocationOverdueJob({ noticeOverdue } as unknown as GhostSeatRevocationOverdueService);

    job.onApplicationBootstrap();
    await jest.advanceTimersByTimeAsync(299_999);
    expect(noticeOverdue).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(1);
    expect(noticeOverdue).toHaveBeenCalledTimes(1);
    await jest.advanceTimersByTimeAsync(3_600_000);
    expect(noticeOverdue).toHaveBeenCalledTimes(1);

    finish(1);
    await jest.advanceTimersByTimeAsync(3_600_000);
    expect(noticeOverdue).toHaveBeenCalledTimes(2);
    await job.onModuleDestroy();
    await jest.advanceTimersByTimeAsync(3_600_000);
    expect(noticeOverdue).toHaveBeenCalledTimes(2);
  });
});
