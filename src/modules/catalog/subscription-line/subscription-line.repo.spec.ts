import type { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { SubscriptionLineRepo } from './subscription-line.repo';
import type { SubscriptionLineRecord } from './subscription-line.types';

describe('SubscriptionLineRepo monthly prices', () => {
  it('returns empty map without hitting DB when lineIds is empty', async () => {
    const subscriptionLine = { findMany: jest.fn() };
    const $queryRaw = jest.fn();
    const repo = new SubscriptionLineRepo({ subscriptionLine, $queryRaw } as unknown as PrismaService);

    await expect(repo.pricesOfMonth([], '2026-11-01')).resolves.toEqual(new Map());
    expect(subscriptionLine.findMany).not.toHaveBeenCalled();
    expect($queryRaw).not.toHaveBeenCalled();
  });

  it.each(['2026-11-01', null])(
    'anchors old price at ledger opening or creation (%s) and upserts within one month',
    async (ledgerOpenedOn) => {
      const history = new Map<string, bigint>();
      const subscriptionLinePrice = {
        findFirst: jest.fn().mockImplementation(() => Promise.resolve(history.size ? { id: 'history' } : null)),
        create: jest
          .fn()
          .mockImplementation(({ data }: { data: { effectiveMonth: Date; monthlyUnitPriceMinor: bigint } }) => {
            history.set(data.effectiveMonth.toISOString().slice(0, 10), data.monthlyUnitPriceMinor);
            return Promise.resolve(data);
          }),
        upsert: jest
          .fn()
          .mockImplementation(({ create }: { create: { effectiveMonth: Date; monthlyUnitPriceMinor: bigint } }) => {
            history.set(create.effectiveMonth.toISOString().slice(0, 10), create.monthlyUnitPriceMinor);
            return Promise.resolve(create);
          }),
      };
      const repo = new SubscriptionLineRepo({} as PrismaService);
      const tx = { subscriptionLinePrice } as unknown as DbTx;
      const line = {
        id: 'line',
        ledgerOpenedOn,
        createdAt: new Date('2026-11-20T00:00:00Z'),
        monthlyUnitPriceMinor: 100_000n,
      } as SubscriptionLineRecord;
      await repo.recordPriceChange(tx, line, '2026-12-01', 120_000n, '2026-11-01');
      await repo.recordPriceChange(tx, { ...line, monthlyUnitPriceMinor: 120_000n }, '2026-12-01', 0n, '2026-11-01');
      expect(history).toEqual(
        new Map([
          ['2026-11-01', 100_000n],
          ['2026-12-01', 0n],
        ]),
      );
      expect(subscriptionLinePrice.create).toHaveBeenCalledTimes(1);
      expect(subscriptionLinePrice.upsert).toHaveBeenLastCalledWith(
        expect.objectContaining({
          where: { lineId_effectiveMonth: { lineId: 'line', effectiveMonth: new Date('2026-12-01T00:00:00Z') } },
          update: { monthlyUnitPriceMinor: 0n },
        }),
      );
    },
  );
});
