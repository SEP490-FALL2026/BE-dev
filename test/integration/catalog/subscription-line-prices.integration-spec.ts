import { randomUUID } from 'node:crypto';
import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { SubscriptionLineRepo } from '../../../src/modules/catalog/subscription-line/subscription-line.repo';
import { InvoiceHarness } from '../../support/invoice-harness';
import { lineWorld } from '../../support/w3-lines-world';

const h = new InvoiceHarness();

describe('SubscriptionLineRepo.pricesOfMonth (integration, H5 #13)', () => {
  beforeAll(async () => {
    await h.start();
  }, 240000);

  afterAll(async () => {
    await h.stop();
  });

  it('selects latest eligible history via DISTINCT ON, preserves 0n, falls back to current price, and forwards tx', async () => {
    const repo = h.ctx.app.get(SubscriptionLineRepo);
    const runner = h.ctx.app.get(TransactionRunner);
    const world = await lineWorld(h.ctx.sql);
    const { vendorId, workspaceId } = await world.vendor('Prices H5 Vendor');
    const p1 = await world.plan(vendorId, 'Plan Multi History');
    const p2 = await world.plan(vendorId, 'Plan Zero');
    const p3 = await world.plan(vendorId, 'Plan No History');
    const subId = await world.period(p1, workspaceId, { startDate: '2026-09-01', quantity: 5 });

    const lineMulti = await world.line(subId, workspaceId, p1, { ledgerOpenedOn: '2026-09-01' });
    const lineZero = await world.line(subId, workspaceId, p2, { ledgerOpenedOn: '2026-09-01' });
    const lineLegacy = await world.line(subId, workspaceId, p3, { ledgerOpenedOn: '2026-09-01' });
    await h.ctx.sql.query(
      `UPDATE subscription_lines SET monthly_unit_price_minor = 120000 WHERE id = ANY($1::uuid[])`,
      [[lineMulti, lineZero]],
    );
    await h.ctx.sql.query(`UPDATE subscription_lines SET monthly_unit_price_minor = 85000 WHERE id = $1`, [lineLegacy]);

    for (const [lineId, effMonth, price] of [
      [lineMulti, '2026-09-01', 90_000],
      [lineMulti, '2026-10-01', 100_000],
      [lineMulti, '2026-11-01', 110_000],
      [lineMulti, '2026-12-01', 150_000],
      [lineZero, '2026-10-01', 0],
    ] as const) {
      await h.ctx.sql.query(
        `INSERT INTO subscription_line_prices (id, line_id, effective_month, monthly_unit_price_minor)
         VALUES ($1, $2, $3::date, $4)`,
        [randomUUID(), lineId, effMonth, price],
      );
    }

    expect(await repo.pricesOfMonth([lineMulti, lineZero, lineLegacy, lineMulti], '2026-11-15')).toEqual(
      new Map([
        [lineMulti, 110_000n],
        [lineZero, 0n],
        [lineLegacy, 85_000n],
      ]),
    );
    expect(await repo.pricesOfMonth([lineMulti], '2026-10-01')).toEqual(new Map([[lineMulti, 100_000n]]));

    await runner.run(async (tx) => {
      expect(await repo.pricesOfMonth([lineZero], '2026-11-01', tx)).toEqual(new Map([[lineZero, 0n]]));
    });
  });
});
