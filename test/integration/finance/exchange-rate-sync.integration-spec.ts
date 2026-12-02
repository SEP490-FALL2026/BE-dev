import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import request from 'supertest';
import { ExchangeRateSyncService } from '../../../src/modules/finance/exchange-rate/exchange-rate-sync.service';
import { FinanceApi } from '../../../src/modules/finance/public/finance.api';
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
  });
});
