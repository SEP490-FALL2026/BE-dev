import type { ConfigService } from '@nestjs/config';
import type { BusinessDate } from '../../../core/business-date';
import { Prisma } from '../../../generated/prisma/client';
import type { EnvironmentVariables } from '../../../infrastructure/config/env-schema';
import type { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { AuditApi } from '../../audit/public/audit.api';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { boundedFetch } from './bounded-fetch.policy';
import type { BoundedFetchError } from './exchange-rate.errors';
import type { ExchangeRateRepo } from './exchange-rate.repo';
import { ExchangeRateSyncService, isRateWithinBounds, medianOf } from './exchange-rate-sync.service';
import { parseVcbJson } from './vcb-json-parser.policy';
import { parseVcbXml } from './vcb-xml-parser.policy';

const ORG_ID = '00000000-0000-4000-8000-000000000001';
const JSON_URL = 'https://www.vietcombank.com.vn/api/exchangerates';
const XML_URL = 'https://portal.vietcombank.com.vn/Usercontrols/TVPortal.TyGia/pXML.aspx';

function urlOf(input: RequestInfo | URL): string {
  if (typeof input === 'string') return input;
  return input instanceof URL ? input.toString() : input.url;
}

function makeResponse(body: string, init: { status?: number; contentType?: string } = {}): Response {
  return new Response(body, {
    status: init.status ?? 200,
    headers: { 'content-type': init.contentType ?? 'application/json; charset=utf-8' },
  });
}

function makeHarness() {
  const recordedRows: Array<{ currency: string; rateDate: string; rate: string; source: string }> = [];
  const audits: Array<{ action: string; after: unknown }> = [];
  let recentVcb: Prisma.Decimal[] = [];
  let lastOutbound: Date | null = null;
  let existing = new Set<BusinessDate>();
  let notPublished = new Set<BusinessDate>();
  let nonWorking = new Set<BusinessDate>();

  const repo = {
    supportedCurrencies: jest.fn(() => Promise.resolve(new Set(['VND', 'USD', 'EUR', 'AUD', 'JPY']))),
    recentVcbRates: jest.fn(() => Promise.resolve(recentVcb)),
    existingDates: jest.fn(() => Promise.resolve(existing)),
    recordRates: jest.fn(
      (rows: Array<{ currency: string; rateDate: BusinessDate; rate: Prisma.Decimal }>, source: string) => {
        for (const r of rows) {
          recordedRows.push({ currency: r.currency, rateDate: r.rateDate, rate: r.rate.toFixed(), source });
        }
        return Promise.resolve(rows.length);
      },
    ),
  } as unknown as ExchangeRateRepo;

  const audit = {
    record: jest.fn((_tx: unknown, input: { action: string; after: unknown }) => {
      audits.push({ action: input.action, after: input.after });
      return Promise.resolve();
    }),
    latestActionAt: jest.fn(() => Promise.resolve(lastOutbound)),
    recentOrganizationActions: jest.fn((_tx: unknown, _org: string, actions: readonly string[]) => {
      if (actions.includes('EXCHANGE_RATE.NOT_PUBLISHED')) {
        return Promise.resolve(
          [...notPublished].map((rateDate) => ({ action: 'EXCHANGE_RATE.NOT_PUBLISHED', after: { rateDate } })),
        );
      }
      const matching = [...audits].reverse().filter((a) => actions.includes(a.action));
      return Promise.resolve(matching);
    }),
  } as unknown as AuditApi;

  const runner = {
    run: jest.fn(<T>(fn: (tx: unknown) => Promise<T>) => fn({})),
  } as unknown as TransactionRunner;

  const orgReads = {
    getOrganization: jest.fn(() => Promise.resolve({ id: ORG_ID, timeZone: 'Asia/Ho_Chi_Minh' })),
  } as unknown as OrganizationReadApi;

  const getNonWorkingDates = jest.fn(() => Promise.resolve(nonWorking));

  const config = {
    get: jest.fn((key: string) => {
      if (key === 'EXCHANGE_RATE_JSON_URL') return JSON_URL;
      if (key === 'EXCHANGE_RATE_XML_URL') return XML_URL;
      if (key === 'NODE_ENV') return 'test';
      return undefined;
    }),
  } as unknown as ConfigService<EnvironmentVariables, true>;

  const service = new ExchangeRateSyncService(runner, repo, orgReads, audit, config);
  return {
    service,
    repo,
    audits,
    recordedRows,
    getNonWorkingDates,
    setRecentVcb: (vals: string[]) => {
      recentVcb = vals.map((v) => new Prisma.Decimal(v));
    },
    setLastOutbound: (d: Date | null) => {
      lastOutbound = d;
    },
    setExisting: (dates: BusinessDate[]) => {
      existing = new Set(dates);
    },
    setNotPublished: (dates: BusinessDate[]) => {
      notPublished = new Set(dates);
    },
    setNonWorking: (dates: BusinessDate[]) => {
      nonWorking = new Set(dates);
    },
  };
}

describe('VCB parsers & boundedFetch', () => {
  it('parses VCB JSON sell rates and skips 0.00 sell entries', () => {
    const parsed = parseVcbJson(
      JSON.stringify({
        Count: 2,
        Date: '2026-12-02T16:55:00+07:00',
        Data: [
          { currencyCode: 'USD', sell: '26,350.00', cash: '26,000.00', transfer: '26,050.00' },
          { currencyCode: 'KRW', sell: '0.00' },
        ],
      }),
    );
    expect(parsed.rateDate).toBe('2026-12-02');
    expect(parsed.rates).toEqual([{ currency: 'USD', sell: '26350.00' }]);
  });

  it('rejects unknown top-level keys in VCB JSON', () => {
    expect(() => parseVcbJson(JSON.stringify({ Date: '2026-12-02', Data: [], unexpected: true }))).toThrow();
  });

  it('parses VCB XML US DateTime (12/2/2026 3:58:02 PM -> 2026-12-02) and rejects DTD/ENTITY', () => {
    const xml = `<?xml version="1.0" encoding="utf-8"?>
<ExrateList>
  <DateTime>12/2/2026 3:58:02 PM</DateTime>
  <Exrate CurrencyCode="USD" CurrencyName="US DOLLAR" Buy="26,000.00" Transfer="26,050.00" Sell="26,350.00" />
  <Exrate CurrencyCode="JPY" CurrencyName="YEN" Buy="170.00" Transfer="171.00" Sell="178.50" />
</ExrateList>`;
    const parsed = parseVcbXml(xml);
    expect(parsed.rateDate).toBe('2026-12-02');
    expect(parsed.rates).toEqual([
      { currency: 'USD', sell: '26350.00' },
      { currency: 'JPY', sell: '178.50' },
    ]);

    expect(() => parseVcbXml('<!DOCTYPE foo [<!ENTITY x "y">]><ExrateList/>')).toThrow(/DTD|ENTITY/i);
  });

  it('refuses HTTP 302 redirects and aborts streams > 64 KiB', async () => {
    await expect(
      boundedFetch(JSON_URL, {
        expectedHost: 'www.vietcombank.com.vn',
        expectedContentTypes: ['application/json'],
        fetchFn: () => Promise.resolve(new Response('', { status: 302, headers: { location: 'https://evil.test' } })),
      }),
    ).rejects.toMatchObject({ code: 'REDIRECT_REFUSED' } satisfies Partial<BoundedFetchError>);

    await expect(
      boundedFetch(JSON_URL, {
        expectedHost: 'www.vietcombank.com.vn',
        expectedContentTypes: ['application/json'],
        maxBytes: 128,
        fetchFn: () => Promise.resolve(makeResponse('x'.repeat(512))),
      }),
    ).rejects.toMatchObject({ code: 'SIZE_EXCEEDED' } satisfies Partial<BoundedFetchError>);
  });

  it('checks rate bounds and ±20% deviation against median of 5 VCB rows', () => {
    const recent = ['25000', '25100', '25200', '25300', '25400'].map((v) => new Prisma.Decimal(v));
    expect(medianOf(recent).toFixed()).toBe('25200');
    expect(isRateWithinBounds(new Prisma.Decimal('26000'), recent)).toEqual({ ok: true });
    expect(isRateWithinBounds(new Prisma.Decimal('31000'), recent)).toEqual({
      ok: false,
      reason: 'DEVIATION_EXCEEDED',
    });
    expect(isRateWithinBounds(new Prisma.Decimal('0.5'), [])).toEqual({ ok: false, reason: 'OUT_OF_RANGE' });
  });
});

describe('ExchangeRateSyncService', () => {
  it('records valid VCB JSON rates and emits FETCHED audit', async () => {
    const h = makeHarness();
    h.service.withDeps({
      now: () => new Date('2026-12-02T10:00:00Z'),
      fetchFn: () =>
        Promise.resolve(
          makeResponse(
            JSON.stringify({
              Date: '2026-12-02T16:55:00+07:00',
              Data: [
                { currencyCode: 'USD', sell: '26,350.00' },
                { currencyCode: 'EUR', sell: '28,100.00' },
                { currencyCode: 'XYZ', sell: '100.00' },
              ],
            }),
          ),
        ),
    });

    const res = await h.service.syncDate(ORG_ID, '2026-12-02', 'DAILY');
    expect(res).toEqual({ recorded: 2, skipped: 1 });
    expect(h.recordedRows).toEqual([
      { currency: 'USD', rateDate: '2026-12-02', rate: '26350', source: 'VCB' },
      { currency: 'EUR', rateDate: '2026-12-02', rate: '28100', source: 'VCB' },
    ]);
    expect(h.audits.map((a) => a.action)).toEqual(['EXCHANGE_RATE.FETCHED']);
  });

  it('rejects >20% deviation and emits FETCH_REJECTED_REPEATEDLY on 3rd consecutive reject across FETCHED cycles (M-1)', async () => {
    const h = makeHarness();
    h.setRecentVcb(['25000', '25100', '25200', '25300', '25400']);
    let day = 1;
    h.service.withDeps({
      now: () => new Date(`2026-12-0${day}T10:00:00Z`),
      fetchFn: () =>
        Promise.resolve(
          makeResponse(
            JSON.stringify({
              Date: `2026-12-0${day}`,
              Data: [
                { currencyCode: 'USD', sell: '35,000.00' },
                { currencyCode: 'EUR', sell: '28,100.00' },
              ],
            }),
          ),
        ),
    });

    await h.service.syncDate(ORG_ID, '2026-12-01', 'DAILY');
    expect(h.audits.map((a) => a.action)).not.toContain('EXCHANGE_RATE.FETCH_REJECTED_REPEATEDLY');

    day = 2;
    await h.service.syncDate(ORG_ID, '2026-12-02', 'DAILY');
    expect(h.audits.map((a) => a.action)).not.toContain('EXCHANGE_RATE.FETCH_REJECTED_REPEATEDLY');

    day = 3;
    const res = await h.service.syncDate(ORG_ID, '2026-12-03', 'DAILY');
    expect(res).toEqual({ recorded: 1, skipped: 1 });
    expect(h.audits.filter((a) => a.action === 'EXCHANGE_RATE.FETCH_REJECTED_REPEATEDLY')).toHaveLength(1);
    expect(h.audits.find((a) => a.action === 'EXCHANGE_RATE.FETCH_REJECTED_REPEATEDLY')?.after).toEqual({
      currency: 'USD',
      count: 3,
    });
  });

  it('falls back to XML on daily JSON failure', async () => {
    const h = makeHarness();
    h.service.withDeps({
      now: () => new Date('2026-12-02T10:00:00Z'),
      fetchFn: (url) => {
        if (urlOf(url).includes('api/exchangerates')) return Promise.resolve(makeResponse('error', { status: 503 }));
        return Promise.resolve(
          makeResponse(
            `<ExrateList><DateTime>12/2/2026 3:58:02 PM</DateTime><Exrate CurrencyCode="USD" Sell="26,200.00" /></ExrateList>`,
            { contentType: 'text/xml; charset=utf-8' },
          ),
        );
      },
    });

    const res = await h.service.syncDate(ORG_ID, '2026-12-02', 'DAILY');
    expect(res).toEqual({ recorded: 1, skipped: 0 });
    expect(h.recordedRows[0]).toMatchObject({ currency: 'USD', rateDate: '2026-12-02', rate: '26200' });
  });

  it('marks backfill date as NOT_PUBLISHED when source Date is earlier than requested date', async () => {
    const h = makeHarness();
    h.service.withDeps({
      now: () => new Date('2026-12-02T10:00:00Z'),
      fetchFn: () =>
        Promise.resolve(
          makeResponse(JSON.stringify({ Date: '2026-11-28', Data: [{ currencyCode: 'USD', sell: '26,200.00' }] })),
        ),
    });

    const res = await h.service.syncDate(ORG_ID, '2026-11-30', 'BACKFILL');
    expect(res).toEqual({ recorded: 0, skipped: 1 });
    expect(h.audits).toEqual([{ action: 'EXCHANGE_RATE.NOT_PUBLISHED', after: { rateDate: '2026-11-30' } }]);
  });

  it('respects 5-minute spacing from persisted audit timestamps across restarts', async () => {
    const h = makeHarness();
    const now = new Date('2026-12-02T10:00:00Z');
    h.setLastOutbound(new Date(now.getTime() - 2 * 60_000));
    const fetchFn = jest.fn();
    h.service.withDeps({ now: () => now, fetchFn });

    const res = await h.service.syncDate(ORG_ID, '2026-12-02', 'DAILY');
    expect(res).toEqual({ recorded: 0, skipped: 1 });
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('syncDailyAndBackfill waits real 5-minute spacing via setTimeout, skips holidays from OperatingParametersApi, and backfills after daily', async () => {
    jest.useFakeTimers({ now: new Date('2026-12-02T10:00:00Z') });
    try {
      const h = makeHarness();
      const queried: Array<{ date: string; atMs: number }> = [];
      h.setExisting(['2026-11-23', '2026-11-24', '2026-11-25']);
      h.setNotPublished(['2026-11-26']);
      h.setNonWorking(['2026-11-27']);
      h.service.withDeps({
        fetchFn: (url) => {
          const date = new URL(urlOf(url)).searchParams.get('date')!;
          queried.push({ date, atMs: Date.now() });
          h.setLastOutbound(new Date());
          return Promise.resolve(
            makeResponse(JSON.stringify({ Date: date, Data: [{ currencyCode: 'USD', sell: '26,300.00' }] })),
          );
        },
      });

      const pending = h.service.syncDailyAndBackfill(h.getNonWorkingDates);
      // Daily runs immediately, then backfill sleeps 5 min for 2026-11-30 and 5 min for 2026-12-01.
      await jest.advanceTimersByTimeAsync(5 * 60_000);
      await jest.advanceTimersByTimeAsync(5 * 60_000);
      const res = await pending;

      expect(queried.map((q) => q.date)).toEqual(['2026-12-02', '2026-11-30', '2026-12-01']);
      expect(queried[1].atMs - queried[0].atMs).toBeGreaterThanOrEqual(5 * 60_000);
      expect(queried[2].atMs - queried[1].atMs).toBeGreaterThanOrEqual(5 * 60_000);
      expect(h.getNonWorkingDates).toHaveBeenCalledWith('2026-11-22', '2026-12-01');
      expect(res.recorded).toBe(3);
    } finally {
      jest.useRealTimers();
    }
  });

  it('throws on daily network failure (JSON + XML both fail) so worker timer schedules retries', async () => {
    const h = makeHarness();
    h.service.withDeps({
      now: () => new Date('2026-12-02T10:00:00Z'),
      fetchFn: () => Promise.resolve(makeResponse('down', { status: 503 })),
    });

    await expect(h.service.syncDailyAndBackfill()).rejects.toThrow();
    expect(h.audits.map((a) => a.action)).toContain('EXCHANGE_RATE.FETCH_FAILED');
  });

  it('exits backfill sleep immediately on cancel() without advancing timers or calling fetch again (R2-I1)', async () => {
    jest.useFakeTimers({ now: new Date('2026-12-02T10:00:00Z') });
    try {
      const h = makeHarness();
      const fetchFn = jest.fn((url: RequestInfo | URL) => {
        const date = new URL(urlOf(url)).searchParams.get('date')!;
        h.setLastOutbound(new Date());
        return Promise.resolve(
          makeResponse(JSON.stringify({ Date: date, Data: [{ currencyCode: 'USD', sell: '26,300.00' }] })),
        );
      });
      h.service.withDeps({ fetchFn });

      const pending = h.service.syncDailyAndBackfill(h.getNonWorkingDates);
      // Let daily sync finish and backfill enter its 5-minute sleep (no fake-timer advancement).
      for (let i = 0; i < 20; i += 1) {
        await Promise.resolve();
      }
      expect(fetchFn).toHaveBeenCalledTimes(1);

      h.service.cancel();
      const res = await pending;

      expect(res).toEqual({ recorded: 1, skipped: 0 });
      expect(fetchFn).toHaveBeenCalledTimes(1);
      expect(h.audits.map((a) => a.action)).not.toContain('EXCHANGE_RATE.FETCH_FAILED');
    } finally {
      jest.useRealTimers();
    }
  });
});
