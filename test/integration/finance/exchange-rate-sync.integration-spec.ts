import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { ConfigService } from '@nestjs/config';
import request from 'supertest';
import type { EnvironmentVariables } from '../../../src/infrastructure/config/env-schema';
import {
  ExchangeRateSyncService,
  MIN_CALL_SPACING_MS,
} from '../../../src/modules/finance/exchange-rate/exchange-rate-sync.service';
import { FinanceApi } from '../../../src/modules/finance/public/finance.api';
import { OperatingParametersApi } from '../../../src/modules/operating-parameters/public/operating-parameters.api';
import { ExchangeRateSyncTimer } from '../../../src/worker/exchange-rate-sync.timer';
import { InvoiceHarness } from '../../support/invoice-harness';

const h = new InvoiceHarness();

describe('Exchange rate VCB sync & read route (integration, PostgreSQL)', () => {
  let server: Server;
  let financeApi: FinanceApi;
  let syncService: ExchangeRateSyncService;

  beforeAll(async () => {
    server = createServer((req, res) => {
      if (req.url?.startsWith('/api/exchangerates')) {
        res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            Date: '2026-12-02T16:55:00+07:00',
            Data: [
              { currencyCode: 'USD', sell: '26,350.00' },
              { currencyCode: 'EUR', sell: '28,100.00' },
            ],
          }),
        );
        return;
      }
      res.writeHead(404);
      res.end();
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const { port } = server.address() as AddressInfo;
    process.env.EXCHANGE_RATE_JSON_URL = `http://127.0.0.1:${port}/api/exchangerates`;
    process.env.EXCHANGE_RATE_XML_URL = `http://127.0.0.1:${port}/xml`;

    await h.start();
    financeApi = h.ctx.app.get(FinanceApi);
    syncService = h.ctx.app.get(ExchangeRateSyncService);
  });

  afterAll(async () => {
    await h.stop();
    await new Promise<void>((resolve) => server?.close(() => resolve()));
  });

  it('syncs VCB rates without overwriting MANUAL rows, reads via FinanceApi, and enforces FINANCE/IT_ADMIN on GET /api/v1/exchange-rates', async () => {
    await financeApi.recordRates(
      [
        {
          organizationId: h.seed.organizationId,
          currency: 'USD',
          rateDate: '2026-12-02',
          rate: '25999',
        },
      ],
      'MANUAL',
    );

    syncService.withDeps({ now: () => new Date('2026-12-02T10:00:00Z') });
    const result = await syncService.syncDate(h.seed.organizationId, '2026-12-02', 'DAILY');
    expect(result.recorded).toBe(1);

    const usd = await financeApi.rateOn('USD', '2026-12-02');
    expect(usd).toMatchObject({ currency: 'USD', rate: '25999', source: 'MANUAL' });

    const eur = await financeApi.rateOn('EUR', '2026-12-02');
    expect(eur).toMatchObject({ currency: 'EUR', rate: '28100', source: 'VCB' });

    const finRes = await request(h.server())
      .get('/api/v1/exchange-rates?currency=USD')
      .set(h.as(h.finance))
      .expect(200);
    const body = h.dataOf<{ items: Array<{ currency: string; rate: string; source: string }> }>(finRes);
    expect(body.items).toHaveLength(1);
    expect(body.items[0]).toMatchObject({ currency: 'USD', rate: '25999', source: 'MANUAL' });

    await request(h.server()).get('/api/v1/exchange-rates').set(h.as(h.employee)).expect(403);

    const invalidDate = await request(h.server())
      .get('/api/v1/exchange-rates?from=2026-13-45')
      .set(h.as(h.finance))
      .expect(422);
    expect((invalidDate.body as { error: { code: string } }).error.code).toBe('VALIDATION_ERROR');
  });

  it('backfills >=2 missing working days with real 5-min spacing, skips DB non_working_dates, and schedules timer retry on daily failure', async () => {
    const operatingParameters = h.ctx.app.get(OperatingParametersApi);
    // Clear prior exchange rates and sync audits so backfill inspects a clean 10-day window before 2026-12-09 (Wed).
    await h.ctx.sql.query('DELETE FROM exchange_rates WHERE organization_id = $1', [h.seed.organizationId]);
    await h.ctx.sql.query(`DELETE FROM audit_logs WHERE organization_id = $1 AND resource_type = 'EXCHANGE_RATE'`, [
      h.seed.organizationId,
    ]);

    // Mark 2026-12-04 (Fri) as a real organization non-working date in PostgreSQL.
    const holiday = '2026-12-04';
    await h.ctx.sql.query(
      `INSERT INTO non_working_dates (date, reason) VALUES ($1::date, $2)
       ON CONFLICT (date) DO UPDATE SET reason = EXCLUDED.reason`,
      [holiday, 'Test holiday for I-1 backfill'],
    );

    // Pre-seed earlier working days in the 10-day window (2026-11-29..2026-12-08) so only 12-07 & 12-08 remain missing
    // (12-04 is holiday, 12-05/12-06 are weekend).
    await financeApi.recordRates(
      ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03'].map((rateDate) => ({
        organizationId: h.seed.organizationId,
        currency: 'USD',
        rateDate,
        rate: '26000',
      })),
      'MANUAL',
    );

    jest.useFakeTimers({
      now: new Date('2026-12-09T10:30:00Z'),
      doNotFake: ['nextTick', 'setImmediate'],
    });
    try {
      const queried: Array<{ date: string; atMs: number }> = [];
      syncService.withDeps({
        now: undefined,
        fetchFn: (input) => {
          const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
          const date = new URL(url).searchParams.get('date')!;
          queried.push({ date, atMs: Date.now() });
          return Promise.resolve(
            new Response(
              JSON.stringify({
                Date: `${date}T16:55:00+07:00`,
                Data: [{ currencyCode: 'USD', sell: '26,350.00' }],
              }),
              { status: 200, headers: { 'content-type': 'application/json; charset=utf-8' } },
            ),
          );
        },
      });

      const pending = financeApi.syncDailyAndBackfill((from, to) => operatingParameters.getNonWorkingDates(from, to));
      await jest.advanceTimersByTimeAsync(MIN_CALL_SPACING_MS);
      await jest.advanceTimersByTimeAsync(MIN_CALL_SPACING_MS);
      const res = await pending;

      expect(res.recorded).toBe(3);
      expect(queried.map((q) => q.date)).toEqual(['2026-12-09', '2026-12-07', '2026-12-08']);
      expect(queried[1].atMs - queried[0].atMs).toBeGreaterThanOrEqual(MIN_CALL_SPACING_MS);
      expect(queried[2].atMs - queried[1].atMs).toBeGreaterThanOrEqual(MIN_CALL_SPACING_MS);
      expect(queried.map((q) => q.date)).not.toContain(holiday);

      // Verify daily network failure propagates through FinanceApi into ExchangeRateSyncTimer 10-min retry.
      await h.ctx.sql.query(`DELETE FROM audit_logs WHERE organization_id = $1 AND resource_type = 'EXCHANGE_RATE'`, [
        h.seed.organizationId,
      ]);
      let dailyAttempts = 0;
      syncService.withDeps({
        now: undefined,
        fetchFn: () => {
          dailyAttempts += 1;
          return Promise.resolve(new Response('unavailable', { status: 503 }));
        },
      });
      const fakeConfig = {
        get: (key: string) => (key === 'EXCHANGE_RATE_SYNC_ENABLED' ? true : undefined),
      } as unknown as ConfigService<EnvironmentVariables, true>;
      const timer = new ExchangeRateSyncTimer(financeApi, operatingParameters, fakeConfig);
      timer.onApplicationBootstrap();

      // Boot trigger at +1 min (attempts JSON + XML = 2 calls), then retry at +10 min (+2 calls).
      await jest.advanceTimersByTimeAsync(60_000);
      expect(dailyAttempts).toBe(2);
      await jest.advanceTimersByTimeAsync(10 * 60_000);
      expect(dailyAttempts).toBe(4);
      await timer.onModuleDestroy();
    } finally {
      jest.useRealTimers();
      await h.ctx.sql.query('DELETE FROM non_working_dates WHERE date = $1::date', [holiday]);
    }
  });
});
