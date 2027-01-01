import { readFileSync } from 'node:fs';
import type { PrismaService } from '../../../../infrastructure/database/prisma.service';
import type { CatalogApi } from '../../../catalog/public/catalog.api';
import type { SubscriptionPeriodApi } from '../../../catalog/public/subscription-period.api';
import type { IdentityAccessApi } from '../../../identity-access/public/identity-access.api';
import type { OperatingParametersApi } from '../../../operating-parameters/public/operating-parameters.api';
import {
  invoiceExtractionResponseV2Schema,
  type InvoiceExtractionResponseV2,
} from '../../ai-service/ai-contract-v2.types';
import type { AiServiceClients } from '../../ai-service/ai-service-clients.service';
import { InvoiceReadingRepo, type InvoiceReadingRecord } from '../../invocation/invoice-reading.repo';
import type { ProviderModeService } from '../../invocation/provider-mode.service';
import type { InvoiceReadingInvocationService } from '../invoice-reading-invocation.service';
import { InvoiceReadingRunService } from '../invoice-reading-run.service';
import { creditPaperOf, signConflictOf } from '../invoice-reading.types';
import { mapInvoice } from '../invoice-span.policy';
import { buildInvoicePrefill } from './invoice-prefill.policy';

describe('buildInvoicePrefill VD-7b & VD-S2a', () => {
  it('VD-7b leaves netAmount empty with CREDIT_NOTE (or EXCHANGE_RATE_MISSING without rate) for VD-5a', () => {
    const vd = JSON.parse(readFileSync('test/fixtures/ai-inv-90/vd.json', 'utf8')) as {
      invoice: Array<{
        id: string;
        locale: 'vi' | 'en';
        textSource: 'PDF_TEXT' | 'OCR';
        businessDate: string;
        sourceText: string;
        header: Record<string, string | null>;
        lines: Array<Record<string, string | null>>;
        taxLines: Array<Record<string, string | null>>;
      }>;
    };
    const c = vd.invoice.find((item) => item.id === 'VD-5a')!;
    const span = (text: string | null) => (text === null ? null : { text });
    const mapped = mapInvoice(
      {
        sourceText: c.sourceText,
        pageCount: 1,
        textTruncated: false,
        header: {
          vendorInvoiceNumber: span(c.header.vendorInvoiceNumber),
          issuedOn: span(c.header.issuedOn),
          sellerName: null,
          currency: span(c.header.currency),
          subtotal: span(c.header.subtotal),
          taxTotal: span(c.header.taxTotal),
          total: span(c.header.total),
          taxLines: c.taxLines.map((t) => ({ label: span(t.label), rate: span(t.rate), amount: span(t.amount) })),
        },
        lines: c.lines.map((l) => ({
          description: span(l.description),
          quantity: span(l.quantity),
          unitPrice: span(l.unitPrice),
          amount: span(l.amount),
          period: span(l.period),
        })),
      },
      c.locale,
      c.businessDate,
      c.textSource,
    );
    const withRate = buildInvoicePrefill({
      result: mapped,
      textSource: 'PDF_TEXT',
      target: { kind: 'SUBSCRIPTION', subscriptionId: '00000000-0000-4000-8000-000000000020' },
      exchangeRate: { currency: 'USD', rate: '25000', rateDate: '2026-12-01' },
      cardFeeBp: 0,
      signConflict: mapped.signConflict === true,
    });
    expect(withRate.body.netAmount).toBeUndefined();
    expect(withRate.cells.netAmount.reasons).toContain('CREDIT_NOTE');

    const withoutRate = buildInvoicePrefill({
      result: mapped,
      textSource: 'PDF_TEXT',
      target: { kind: 'SUBSCRIPTION', subscriptionId: '00000000-0000-4000-8000-000000000020' },
      cardFeeBp: 0,
      signConflict: mapped.signConflict === true,
    });
    expect(withoutRate.body.netAmount).toBeUndefined();
    expect(withoutRate.cells.netAmount.reasons).toContain('EXCHANGE_RATE_MISSING');
  });

  it('VD-S2a does not prefill netAmount when refund amounts are printed as ($60.00 USD)', () => {
    const span = (text: string | null) => (text === null ? null : { text });
    const mapped = mapInvoice(
      {
        sourceText: [
          'Currency: USD',
          'Seat 2 ($30.00 USD) ($60.00 USD)',
          'Subtotal ($60.00 USD)',
          'Tax ($6.00 USD)',
          'Total ($66.00 USD)',
        ].join('\n'),
        pageCount: 1,
        textTruncated: false,
        header: {
          vendorInvoiceNumber: null,
          issuedOn: null,
          sellerName: null,
          currency: span('USD'),
          subtotal: span('60.00'),
          taxTotal: span('6.00'),
          total: span('66.00'),
        },
        lines: [
          {
            description: span('Seat'),
            quantity: span('2'),
            unitPrice: span('30.00'),
            amount: span('60.00'),
            period: null,
          },
        ],
      },
      'en',
      '2026-12-15',
      'PDF_TEXT',
    );
    const out = buildInvoicePrefill({
      result: mapped,
      textSource: 'PDF_TEXT',
      target: { kind: 'SUBSCRIPTION', subscriptionId: '00000000-0000-4000-8000-000000000020' },
      exchangeRate: { currency: 'USD', rate: '25000', rateDate: '2026-12-01' },
      cardFeeBp: 0,
      signConflict: mapped.signConflict === true,
    });
    expect(mapped.signConflict).toBe(true);
    expect(out.body.netAmount).toBeUndefined();
    expect(out.body.deductibleTax).toBeUndefined();
  });
});

const baseV2 = invoiceExtractionResponseV2Schema.parse(
  JSON.parse(readFileSync('test/fixtures/ai-contract-v2/invoice.response.ok.json', 'utf8')),
);
const a3Row = {
  id: 'row-a3',
  organizationId: 'org',
  providerMode: 'MODEL',
  documentId: 'document',
  requestedByAppUserId: 'account',
};

async function runA3Passes(first: InvoiceExtractionResponseV2, second: InvoiceExtractionResponseV2) {
  const updateMany = jest.fn().mockResolvedValue({ count: 1 });
  const readings = new InvoiceReadingRepo({ purchaseInvoiceReading: { updateMany } } as unknown as PrismaService);
  jest.spyOn(readings, 'claimNext').mockResolvedValue(a3Row as InvoiceReadingRecord);
  const readInvoice = jest.fn().mockResolvedValueOnce(first).mockResolvedValueOnce(second);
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
  expect(readInvoice).toHaveBeenCalledTimes(2);
  return finish.mock.calls[0][3];
}

describe('second-pass signConflict guard (A3)', () => {
  it('VD-A3a keeps pass-1 signConflict and leaves netAmount empty with AMBIGUOUS when pass 2 drops total', async () => {
    const sourceText = 'Currency: USD\nSubtotal 2,000.00\nTotal (2,200.00)';
    const first: InvoiceExtractionResponseV2 = {
      ...baseV2,
      schemaVersion: 'inv-schema-v2',
      textSource: 'PDF_TEXT',
      parsed: {
        sourceText,
        pageCount: 1,
        textTruncated: false,
        header: {
          vendorInvoiceNumber: null,
          issuedOn: null,
          sellerName: null,
          currency: { text: 'USD' },
          subtotal: { text: '2,000.00' },
          taxTotal: null,
          total: { text: '2,200.00' },
          taxLines: [],
        },
        lines: [],
      },
    };
    const second: InvoiceExtractionResponseV2 = {
      ...first,
      parsed: {
        ...first.parsed!,
        header: { ...first.parsed!.header, total: null },
      },
    };

    expect(mapInvoice(first.parsed!, 'vi', '2026-12-18', 'PDF_TEXT').signConflict).toBe(true);
    const result = await runA3Passes(first, second);
    const signConflict = signConflictOf({ fields: result.fields });
    const creditPaper = creditPaperOf({ fields: result.fields });
    expect(signConflict).toBe(true);

    const prefill = buildInvoicePrefill({
      result: result.fields!,
      textSource: 'PDF_TEXT',
      target: { kind: 'SUBSCRIPTION', subscriptionId: '00000000-0000-4000-8000-000000000020' },
      exchangeRate: { currency: 'USD', rate: '26000', rateDate: '2026-12-01' },
      cardFeeBp: 0,
      signConflict,
      creditPaper,
    });
    expect(prefill.body.netAmount).toBeUndefined();
    expect(prefill.cells.netAmount.reasons).toContain('AMBIGUOUS');
  });

  it('VD-A3b prefers pass 2 on a credit note when pass 1 has signConflict and pass 2 verifies closed negative totals', async () => {
    const sourceText = [
      'CREDIT NOTE',
      'Currency: USD',
      'Figma Seat 1 (2,000.00) (2,000.00)',
      'Subtotal (2,000.00)',
      'Tax (200.00)',
      'Total (2,200.00)',
    ].join('\n');
    const first: InvoiceExtractionResponseV2 = {
      ...baseV2,
      schemaVersion: 'inv-schema-v2',
      textSource: 'PDF_TEXT',
      parsed: {
        sourceText,
        pageCount: 1,
        textTruncated: false,
        header: {
          vendorInvoiceNumber: null,
          issuedOn: null,
          sellerName: null,
          currency: { text: 'USD' },
          subtotal: { text: '2,000.00' },
          taxTotal: null,
          total: { text: '2,200.00' },
          taxLines: [],
        },
        lines: [],
      },
    };
    const second: InvoiceExtractionResponseV2 = {
      ...baseV2,
      schemaVersion: 'inv-schema-v2',
      textSource: 'PDF_TEXT',
      parsed: {
        sourceText,
        pageCount: 1,
        textTruncated: false,
        header: {
          vendorInvoiceNumber: null,
          issuedOn: null,
          sellerName: null,
          currency: { text: 'USD' },
          subtotal: { text: '2,000.00' },
          taxTotal: { text: '200.00' },
          total: { text: '2,200.00' },
          taxLines: [],
        },
        lines: [
          {
            description: { text: 'Figma Seat' },
            quantity: { text: '1' },
            unitPrice: { text: '2,000.00' },
            amount: { text: '2,000.00' },
            period: null,
          },
        ],
      },
    };

    expect(mapInvoice(first.parsed!, 'vi', '2026-12-18', 'PDF_TEXT').signConflict).toBe(true);
    const result = await runA3Passes(first, second);
    const signConflict = signConflictOf({ fields: result.fields });
    const creditPaper = creditPaperOf({ fields: result.fields });
    expect(signConflict).toBe(false);
    expect(result.fields?.fields.subtotal).toEqual({ status: 'VERIFIED', value: '-2000' });
    expect(result.fields?.fields.taxTotal).toEqual({ status: 'VERIFIED', value: '-200' });
    expect(result.fields?.fields.total).toEqual({ status: 'VERIFIED', value: '-2200' });

    const prefill = buildInvoicePrefill({
      result: result.fields!,
      textSource: 'PDF_TEXT',
      target: { kind: 'SUBSCRIPTION', subscriptionId: '00000000-0000-4000-8000-000000000020' },
      exchangeRate: { currency: 'USD', rate: '26000', rateDate: '2026-12-01' },
      cardFeeBp: 0,
      signConflict,
      creditPaper,
    });
    expect(prefill.body.netAmount).toBeUndefined();
    expect(prefill.cells.netAmount.reasons).toContain('CREDIT_NOTE');
  });
});
