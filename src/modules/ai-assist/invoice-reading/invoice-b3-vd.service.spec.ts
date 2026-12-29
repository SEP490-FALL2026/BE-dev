import { readFileSync } from 'node:fs';
import type { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { CatalogApi } from '../../catalog/public/catalog.api';
import type { SubscriptionPeriodApi } from '../../catalog/public/subscription-period.api';
import type { IdentityAccessApi } from '../../identity-access/public/identity-access.api';
import type { OperatingParametersApi } from '../../operating-parameters/public/operating-parameters.api';
import { invoiceExtractionResponseV2Schema } from '../ai-service/ai-contract-v2.types';
import { AiServiceUnavailableError } from '../ai-service/ai-service.errors';
import type { AiServiceClients } from '../ai-service/ai-service-clients.service';
import { InvoiceReadingRepo, type InvoiceReadingRecord } from '../invocation/invoice-reading.repo';
import type { ProviderModeService } from '../invocation/provider-mode.service';
import type { InvoiceReadingInvocationService } from './invoice-reading-invocation.service';
import { canPreferSecondPass, InvoiceReadingRunService, invoiceLocale } from './invoice-reading-run.service';
import { emptyInvoice, mapInvoice } from './invoice-span.policy';

const fixture = invoiceExtractionResponseV2Schema.parse(
  JSON.parse(readFileSync('test/fixtures/ai-contract-v2/invoice.response.ok.json', 'utf8')),
);
const row = {
  id: 'row',
  organizationId: 'org',
  providerMode: 'MODEL',
  documentId: 'document',
  requestedByAppUserId: 'account',
};

describe('invoice B3 VD-8..VD-12 (SPEC 0.4 §4.4)', () => {
  it('VD-8 keeps vi pass for EUR invoice with vi thousands separator and verifies total 1234.56', () => {
    const parsedEurVi = {
      ...fixture.parsed!,
      sourceText: 'Tổng cộng: 1.234,56 EUR',
      header: {
        ...fixture.parsed!.header,
        currency: { text: 'EUR' },
        subtotal: null,
        taxTotal: null,
        total: { text: '1.234,56' },
      },
      lines: [],
    };
    expect(invoiceLocale(parsedEurVi)).toBe('vi');
    const mapped = mapInvoice(parsedEurVi, 'vi', '2026-12-18');
    expect(mapped.fields.total).toEqual({ status: 'VERIFIED', value: '1234.56' });
  });

  it('keeps en locale for USD invoice with small decimal unit price 0.008', () => {
    const parsedSmallDecimal = {
      ...fixture.parsed!,
      sourceText: 'USD\nActions minutes usage 12.5 0.008 0.10\nTotal 60.10',
      header: {
        ...fixture.parsed!.header,
        currency: { text: 'USD' },
        subtotal: null,
        taxTotal: null,
        total: { text: '60.10' },
      },
      lines: [],
    };
    expect(invoiceLocale(parsedSmallDecimal)).toBe('en');
  });

  it('VD-9 selects en second pass when source only has English thousands separator', () => {
    const parsedEn = {
      ...fixture.parsed!,
      sourceText: 'Total USD 1,234.56',
      header: { ...fixture.parsed!.header, currency: { text: 'USD' } },
    };
    expect(invoiceLocale(parsedEn)).toBe('en');
  });

  it('VD-9b does not trigger second pass when source has both vi and en thousands separators', () => {
    const parsedMixed = {
      ...fixture.parsed!,
      sourceText: 'VND 1.234.000\nUSD 1,234.56',
      header: { ...fixture.parsed!.header, currency: { text: 'USD' } },
    };
    expect(invoiceLocale(parsedMixed)).toBe('vi');
  });

  it('VD-9c keeps first pass when first pass total is VERIFIED and second pass total is null', () => {
    const first = emptyInvoice();
    first.fields.total = { status: 'VERIFIED', value: '1234.56' };
    const second = emptyInvoice();
    second.fields.total = { status: 'NOT_FOUND', value: null };
    expect(canPreferSecondPass(first, second)).toBe(false);
  });

  it('VD-F6e rejects second pass when VERIFIED issuedOn or vendorInvoiceNumber differs, accepts when first is empty', () => {
    const base = () => {
      const m = emptyInvoice();
      m.fields.total = { status: 'VERIFIED', value: '100' };
      m.fields.issuedOn = { status: 'VERIFIED', value: '2026-12-01' };
      m.fields.vendorInvoiceNumber = { status: 'VERIFIED', value: 'INV-01' };
      return m;
    };
    const diffDate = base();
    diffDate.fields.issuedOn = { status: 'VERIFIED', value: '2026-12-31' };
    expect(canPreferSecondPass(base(), diffDate)).toBe(false);

    const diffNumber = base();
    diffNumber.fields.vendorInvoiceNumber = { status: 'VERIFIED', value: 'INV-02' };
    expect(canPreferSecondPass(base(), diffNumber)).toBe(false);

    const emptyFirstDate = base();
    emptyFirstDate.fields.issuedOn = { status: 'NOT_FOUND', value: null };
    expect(canPreferSecondPass(emptyFirstDate, diffDate)).toBe(true);
  });

  const vdLocale = JSON.parse(readFileSync('test/fixtures/ai-g4-fix/vd.json', 'utf8')) as {
    invoiceLocale: Array<{ id: string; sourceText: string; currency: string | null; expect: 'vi' | 'en' }>;
  };

  for (const c of vdLocale.invoiceLocale) {
    it(`VD-${c.id} selects invoiceLocale=${c.expect}`, () => {
      const parsed = {
        ...fixture.parsed!,
        sourceText: c.sourceText,
        header: { ...fixture.parsed!.header, currency: c.currency ? { text: c.currency } : null },
        lines: [],
      };
      expect(invoiceLocale(parsed)).toBe(c.expect);
    });
  }

  it('VD-10 skips second pass and keeps first pass when AI_ENABLED turns OFF during pass 1', async () => {
    let enabled = 'ON';
    const usdEnFixture = {
      ...fixture,
      parsed: {
        ...fixture.parsed!,
        sourceText: 'USD 1,234.56',
        header: { ...fixture.parsed!.header, currency: { text: 'USD' }, total: { text: '1,234.56' } },
        lines: [],
      },
    };
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    const readings = new InvoiceReadingRepo({ purchaseInvoiceReading: { updateMany } } as unknown as PrismaService);
    jest.spyOn(readings, 'claimNext').mockResolvedValue(row as InvoiceReadingRecord);
    const readInvoice = jest.fn().mockImplementation(() => {
      enabled = 'OFF';
      return Promise.resolve(usdEnFixture);
    });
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
        getValue: (key: string) => Promise.resolve(key === 'AI_ENABLED' ? enabled : 'ON'),
        today: () => Promise.resolve('2026-12-18'),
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

    await expect(service.runOnce(new AbortController().signal)).resolves.toBe(true);
    expect(readInvoice).toHaveBeenCalledTimes(1);
    expect(finish).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      'invocation',
      expect.objectContaining({ state: 'COMPLETED' }),
      false,
      expect.any(Function),
    );
  });

  it('VD-12 records FAILED AI.PROVIDER_UNAVAILABLE (not NOT_READABLE) on 503 BUSY', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    const readings = new InvoiceReadingRepo({ purchaseInvoiceReading: { updateMany } } as unknown as PrismaService);
    jest.spyOn(readings, 'claimNext').mockResolvedValue(row as InvoiceReadingRecord);
    const readInvoice = jest.fn().mockRejectedValueOnce(new AiServiceUnavailableError(503, 'BUSY'));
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
        today: () => Promise.resolve('2026-12-18'),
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

    await expect(service.runOnce(new AbortController().signal)).resolves.toBe(true);
    expect(finish).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      'invocation',
      expect.objectContaining({
        state: 'FAILED',
        outcome: expect.objectContaining({ status: 'FAILED', errorCode: 'AI.PROVIDER_UNAVAILABLE' }) as unknown,
      }),
      false,
      expect.any(Function),
    );
  });

  it('VD-7c keeps vi pass when rule 6 verifies unitPrice and en pass yields a different unitPrice', () => {
    const parsed = {
      sourceText: 'USD\nQty Description Amount Unit price\n8 Team seat 44.800.000 5.600.000',
      pageCount: 1,
      textTruncated: false,
      header: {
        vendorInvoiceNumber: null,
        issuedOn: null,
        sellerName: null,
        currency: { text: 'USD' },
        subtotal: null,
        taxTotal: null,
        total: null,
      },
      lines: [
        {
          description: { text: 'Team seat' },
          quantity: { text: '8' },
          unitPrice: { text: '5.600.000' },
          amount: { text: '44.800.000' },
          period: null,
        },
      ],
    };
    const vi = mapInvoice(parsed, 'vi', '2026-12-15');
    const en = mapInvoice(parsed, 'en', '2026-12-15');
    expect(vi.lines[0].unitPrice).toEqual({ status: 'VERIFIED', value: '5600000' });
    expect(en.lines[0].unitPrice).toEqual({ status: 'NEEDS_CHECK', value: null, reason: 'AMBIGUOUS' });
    expect(canPreferSecondPass(vi, en)).toBe(false);
    const enDiff = { ...en, lines: [{ ...en.lines[0], unitPrice: { status: 'VERIFIED' as const, value: '5.6' } }] };
    expect(canPreferSecondPass(vi, enDiff)).toBe(false);
  });
});
