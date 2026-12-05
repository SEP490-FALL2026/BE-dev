import { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { UsageSetupRepo } from './usage-setup.repo';

function clientWith(completedImport: boolean, collectorDay: boolean) {
  return {
    usageImport: { findFirst: jest.fn().mockResolvedValue(completedImport ? { id: 'import' } : null) },
    aiUsageDay: { findFirst: jest.fn().mockResolvedValue(collectorDay ? { id: 'day' } : null) },
  };
}

describe('UsageSetupRepo.hasUsage', () => {
  it.each([
    [false, false, false],
    [true, false, true],
    [false, true, true],
    [true, true, true],
  ])('completed import=%s, collector day=%s returns %s', async (completed, day, expected) => {
    const client = clientWith(completed, day);
    const repo = new UsageSetupRepo(client as unknown as PrismaService);

    await expect(repo.hasUsage()).resolves.toBe(expected);
    expect(client.usageImport.findFirst).toHaveBeenCalledWith({ where: { status: 'COMPLETED' }, select: { id: true } });
    expect(client.aiUsageDay.findFirst).toHaveBeenCalledWith({ select: { id: true } });
  });

  it('uses the caller transaction for both reads', async () => {
    const base = clientWith(false, false);
    const tx = clientWith(false, true);
    const repo = new UsageSetupRepo(base as unknown as PrismaService);

    await expect(repo.hasUsage(tx as unknown as DbTx)).resolves.toBe(true);
    expect(base.usageImport.findFirst).not.toHaveBeenCalled();
    expect(base.aiUsageDay.findFirst).not.toHaveBeenCalled();
    expect(tx.usageImport.findFirst).toHaveBeenCalledTimes(1);
    expect(tx.aiUsageDay.findFirst).toHaveBeenCalledTimes(1);
  });

  it('propagates read failures instead of reporting an incomplete checklist', async () => {
    const client = clientWith(false, false);
    const error = new Error('database unavailable');
    client.usageImport.findFirst.mockRejectedValue(error);

    await expect(new UsageSetupRepo(client as unknown as PrismaService).hasUsage()).rejects.toBe(error);
    expect(client.aiUsageDay.findFirst).not.toHaveBeenCalled();
  });

  it('waits for the import read before reading collector days in the transaction', async () => {
    const tx = clientWith(false, false);
    let finishImport!: (row: null) => void;
    tx.usageImport.findFirst.mockReturnValue(
      new Promise<null>((resolve) => {
        finishImport = resolve;
      }),
    );
    const result = new UsageSetupRepo({} as PrismaService).hasUsage(tx as unknown as DbTx);
    const collectorReadsBeforeImportFinished = tx.aiUsageDay.findFirst.mock.calls.length;

    finishImport(null);
    await expect(result).resolves.toBe(false);
    expect(collectorReadsBeforeImportFinished).toBe(0);
  });
});
