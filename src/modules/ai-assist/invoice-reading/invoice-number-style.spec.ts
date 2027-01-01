import { readFileSync } from 'node:fs';
import { businessDateAt } from '../../../core/business-date';
import type { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { CatalogApi } from '../../catalog/public/catalog.api';
import type { SubscriptionPeriodApi } from '../../catalog/public/subscription-period.api';
import type { IdentityAccessApi } from '../../identity-access/public/identity-access.api';
import type { OperatingParametersApi } from '../../operating-parameters/public/operating-parameters.api';
import { invoiceExtractionResponseV2Schema } from '../ai-service/ai-contract-v2.types';
import type { AiServiceClients } from '../ai-service/ai-service-clients.service';
import { InvoiceReadingRepo, type InvoiceReadingRecord } from '../invocation/invoice-reading.repo';
import type { ProviderModeService } from '../invocation/provider-mode.service';
import type { InvoiceReadingInvocationService } from './invoice-reading-invocation.service';
import { InvoiceReadingRunService, invoiceLocale } from './invoice-reading-run.service';
import { mapInvoice, spanToValue } from './invoice-span.policy';
import { classifyLine } from './prefill/invoice-layout.policy';

const span = (text: string) => ({ text });
const today = '2026-11-30';
const fixture = invoiceExtractionResponseV2Schema.parse(
  JSON.parse(readFileSync('test/fixtures/ai-contract-v2/invoice.response.ok.json', 'utf8')),
);
const englishVndSource = [
  'ChatGPT Business 5 ₫649,000 ₫3,245,000',
  'Subtotal ₫3,245,000',
  '5 Standard seats free for 1 month -₫3,245,000',
  'Total ₫0',
].join('\n');

const baseParsed = {
  sourceText: englishVndSource,
  textTruncated: false,
  pageCount: 1,
  header: {
    vendorInvoiceNumber: span('INV-0001'),
    issuedOn: span('2026-11-20'),
    sellerName: span('Vendor'),
    currency: span('₫'),
    subtotal: span('3,245,000'),
    taxTotal: null,
    total: span('0'),
  },
  lines: [],
};

function setupRunService(response = fixture) {
  const updateMany = jest.fn().mockResolvedValue({ count: 1 });
  const readings = new InvoiceReadingRepo({ purchaseInvoiceReading: { updateMany } } as unknown as PrismaService);
  jest.spyOn(readings, 'claimNext').mockResolvedValue({
    id: 'row',
    organizationId: 'org',
    providerMode: 'MODEL',
    documentId: 'document',
    requestedByAppUserId: 'account',
  } as InvoiceReadingRecord);
  const readInvoice = jest.fn().mockResolvedValue(response);
  const finish = jest.fn<void, Parameters<InvoiceReadingInvocationService['finish']>>();
  const service = new InvoiceReadingRunService(
    {
      readPurchaseDocument: () =>
        Promise.resolve({
          organizationId: 'org',
          mediaType: 'application/pdf',
          sizeBytes: 5,
          readBytes: () => Promise.resolve(Buffer.from('%PDF-')),
        }),
    } as unknown as CatalogApi,
    {
      employeeIdsOfAccounts: () => Promise.resolve(new Map([['account', 'employee']])),
    } as unknown as IdentityAccessApi,
    {
      getValue: () => Promise.resolve('ON'),
      today: () => Promise.resolve(businessDateAt(new Date(Date.now()), 'Asia/Ho_Chi_Minh')),
    } as unknown as OperatingParametersApi,
    { current: () => Promise.resolve('MODEL') } as unknown as ProviderModeService,
    readings,
    {
      forMode: () => ({ warmup: () => Promise.resolve(), readInvoice }),
      timeoutMs: () => 120_000,
    } as unknown as AiServiceClients,
    {
      expire: jest.fn(),
      admit: () => Promise.resolve('invocation'),
      finish,
    } as unknown as InvoiceReadingInvocationService,
    {} as SubscriptionPeriodApi,
  );
  return { service, readInvoice, finish };
}

describe('invoice number style (English-formatted VND and currency-prefixed negatives)', () => {
  it('VD-1: detects English-style VND numbers, re-reads with en, and verifies 649,000, 3,245,000, and ₫', async () => {
    if (fixture.schemaVersion !== 'inv-schema-v1' || !fixture.parsed) throw new Error('expected v1 fixture');
    const viPass = {
      ...fixture,
      parsed: {
        ...fixture.parsed,
        sourceText: englishVndSource,
        header: { ...fixture.parsed.header, currency: null, subtotal: null, taxTotal: null, total: null },
        lines: [
          {
            description: span('ChatGPT Business'),
            quantity: span('5'),
            unitPrice: span('649.000'),
            amount: span('3.245.000'),
            period: null,
          },
        ],
      },
    };
    const enPass = {
      ...fixture,
      parsed: {
        ...fixture.parsed,
        sourceText: englishVndSource,
        header: {
          ...fixture.parsed.header,
          currency: span('₫'),
          subtotal: span('3,245,000'),
          taxTotal: null,
          total: span('0'),
        },
        lines: [
          {
            description: span('ChatGPT Business'),
            quantity: span('5'),
            unitPrice: span('649,000'),
            amount: span('3,245,000'),
            period: null,
          },
          {
            description: span('5 Standard seats free for 1 month'),
            quantity: null,
            unitPrice: null,
            amount: span('-3,245,000'),
            period: null,
          },
        ],
      },
    };
    const { service, readInvoice, finish } = setupRunService();
    readInvoice.mockReset();
    readInvoice.mockResolvedValueOnce(viPass).mockResolvedValueOnce(enPass);

    expect(invoiceLocale(viPass.parsed)).toBe('en');
    expect(invoiceLocale(enPass.parsed)).toBe('en');

    await expect(service.runOnce(new AbortController().signal)).resolves.toBe(true);
    expect(readInvoice).toHaveBeenCalledTimes(2);
    expect(readInvoice).toHaveBeenNthCalledWith(1, expect.objectContaining({ locale: 'vi' }), expect.any(AbortSignal));
    expect(readInvoice).toHaveBeenNthCalledWith(2, expect.objectContaining({ locale: 'en' }), expect.any(AbortSignal));

    const result = finish.mock.calls[0][3];
    expect(result.fields?.fields.currency).toEqual({ status: 'VERIFIED', value: 'VND' });
    expect(result.fields?.lines[0].unitPrice).toEqual({ status: 'VERIFIED', value: '649000' });
    expect(result.fields?.lines[0].amount).toEqual({ status: 'NEEDS_CHECK', value: null, reason: 'AMBIGUOUS' });
  });

  it('VD-2: verifies negative VND with currency symbol and classifies the credit line as CREDIT', () => {
    const reading = mapInvoice(
      {
        ...baseParsed,
        lines: [
          {
            description: span('ChatGPT Business'),
            quantity: span('5'),
            unitPrice: span('649,000'),
            amount: span('3,245,000'),
            period: null,
          },
          {
            description: span('5 Standard seats free for 1 month'),
            quantity: null,
            unitPrice: null,
            amount: span('-3,245,000'),
            period: null,
          },
        ],
      },
      'en',
      today,
    );
    expect(reading.lines[1].amount).toEqual({ status: 'VERIFIED', value: '-3245000' });
    const kind = classifyLine(reading.lines[1], {
      subtotal: reading.fields.subtotal?.value ?? null,
      taxTotal: reading.fields.taxTotal?.value ?? null,
      total: reading.fields.total?.value ?? null,
      taxLineAmounts: [],
      primaryPeriod: null,
      cycleMonths: 1,
    });
    expect(kind).toBe('CREDIT');
  });

  it('VD-3: verifies Total ₫0 as total = 0', () => {
    const reading = mapInvoice(baseParsed, 'en', today);
    expect(reading.fields.total).toEqual({ status: 'VERIFIED', value: '0' });
  });

  it('VD-4: keeps vi locale with a single AI call for Vietnamese VAT invoice text (and mixed dot/comma text)', async () => {
    if (fixture.schemaVersion !== 'inv-schema-v1' || !fixture.parsed) throw new Error('expected v1 fixture');
    const vatParsed = {
      ...fixture.parsed,
      sourceText: 'HÓA ĐƠN GIÁ TRỊ GIA TĂNG\nMã số thuế: 0312345678\nCộng tiền hàng: 1.234.000 VNĐ',
      header: {
        ...fixture.parsed.header,
        currency: span('VNĐ'),
        subtotal: span('1.234.000'),
        taxTotal: null,
        total: span('1.234.000'),
      },
      lines: [],
    };
    expect(invoiceLocale(vatParsed)).toBe('vi');
    expect(invoiceLocale({ ...vatParsed, sourceText: `${vatParsed.sourceText}\nRef 1,000` })).toBe('vi');

    const { service, readInvoice } = setupRunService({ ...fixture, parsed: vatParsed });
    await expect(service.runOnce(new AbortController().signal)).resolves.toBe(true);
    expect(readInvoice).toHaveBeenCalledTimes(1);
    expect(readInvoice).toHaveBeenCalledWith(expect.objectContaining({ locale: 'vi' }), expect.any(AbortSignal));
  });

  it('VD-5: keeps USD 1,234 as AMBIGUOUS in en locale', () => {
    const reading = mapInvoice(
      {
        ...baseParsed,
        sourceText: 'USD 1,234',
        header: { ...baseParsed.header, currency: span('USD'), subtotal: span('1,234'), total: null },
      },
      'en',
      today,
    );
    expect(reading.fields.subtotal).toEqual({ status: 'NEEDS_CHECK', value: null, reason: 'AMBIGUOUS' });
    expect(spanToValue(span('1,234'), 'number', 'en', 'USD 1,234', false)).toEqual({
      status: 'NEEDS_CHECK',
      value: null,
      reason: 'AMBIGUOUS',
    });
  });

  it.each([
    ['649,5', 'en'],
    ['649,5', 'vi'],
    ['1.5', 'en'],
    ['1.5', 'vi'],
  ] as const)('VD-6: keeps fractional VND %s at %s locale as AMBIGUOUS', (text, locale) => {
    const reading = mapInvoice(
      {
        ...baseParsed,
        sourceText: `₫${text}`,
        header: { ...baseParsed.header, currency: span('₫'), subtotal: span(text), total: null },
      },
      locale,
      today,
    );
    expect(reading.fields.subtotal).toEqual({ status: 'NEEDS_CHECK', value: null, reason: 'AMBIGUOUS' });
  });

  it('VD-7: keeps Vietnamese dot-grouped VND 649.000 at vi locale as 649000', () => {
    const reading = mapInvoice(
      {
        ...baseParsed,
        sourceText: 'VNĐ 649.000',
        header: { ...baseParsed.header, currency: span('VNĐ'), subtotal: span('649.000'), total: null },
      },
      'vi',
      today,
    );
    expect(reading.fields.subtotal).toEqual({ status: 'VERIFIED', value: '649000' });
  });

  it('VD-K3 maps a 12,000-character invoice of repeated short numbers within budget', () => {
    const rows = Array.from({ length: 10 }, (_, i) => `A${i} 1 5 5`);
    const filler = '5\nA 1 5 5\n'.repeat(1190);
    const sourceText = `${rows.join('\n')}\n${filler}`.slice(0, 12_000);
    const parsed = {
      ...baseParsed,
      sourceText,
      header: { ...baseParsed.header, currency: null, subtotal: null, taxTotal: null, total: null },
      lines: rows.map((_, i) => ({
        description: span(`A${i}`),
        quantity: span('1'),
        unitPrice: span('5'),
        amount: span('5'),
        period: null,
      })),
    };
    const times: number[] = [];
    for (let i = 0; i < 5; i += 1) {
      const start = performance.now();
      mapInvoice(parsed, 'en', today);
      times.push(performance.now() - start);
    }
    times.sort((a, b) => a - b);
    expect(times[2]).toBeLessThan(1_000);

    const emptyStart = performance.now();
    mapInvoice({ ...parsed, lines: [] }, 'en', today);
    expect(performance.now() - emptyStart).toBeLessThan(1_000);
  });
});
