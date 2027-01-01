import { readFileSync } from 'node:fs';
import type { PrismaService } from '../../../../infrastructure/database/prisma.service';
import type { CatalogApi } from '../../../catalog/public/catalog.api';
import type { SubscriptionPeriodApi } from '../../../catalog/public/subscription-period.api';
import type { IdentityAccessApi } from '../../../identity-access/public/identity-access.api';
import type { OperatingParametersApi } from '../../../operating-parameters/public/operating-parameters.api';
import {
  invoiceExtractionResponseV2Schema,
  type InvoiceExtractionResponseV2,
  type InvoiceTextSource,
} from '../../ai-service/ai-contract-v2.types';
import type { AiServiceClients } from '../../ai-service/ai-service-clients.service';
import { InvoiceReadingRepo, type InvoiceReadingRecord } from '../../invocation/invoice-reading.repo';
import type { ProviderModeService } from '../../invocation/provider-mode.service';
import type { InvoiceReadingInvocationService } from '../invoice-reading-invocation.service';
import { InvoiceReadingRunService } from '../invoice-reading-run.service';
import { creditPaperOf, signConflictOf } from '../invoice-reading.types';
import { buildInvoicePrefill } from './invoice-prefill.policy';

const baseV2 = invoiceExtractionResponseV2Schema.parse(
  JSON.parse(readFileSync('test/fixtures/ai-contract-v2/invoice.response.ok.json', 'utf8')),
);
const c6Row = {
  id: 'row-c6',
  organizationId: 'org',
  providerMode: 'MODEL',
  documentId: 'document',
  requestedByAppUserId: 'account',
};
const span = (text: string | null) => (text === null ? null : { text });

function makeResponse(
  sourceText: string,
  header: {
    vendorInvoiceNumber?: string | null;
    sellerName?: string | null;
    currency: string | null;
    subtotal: string | null;
    taxTotal: string | null;
    total: string | null;
    taxLines?: Array<[string | null, string | null, string | null]>;
  },
  lines: Array<[string, string | null, string | null, string | null]> = [],
  textSource: InvoiceTextSource = 'PDF_TEXT',
): InvoiceExtractionResponseV2 {
  return {
    ...baseV2,
    schemaVersion: 'inv-schema-v2',
    textSource,
    parsed: {
      sourceText,
      pageCount: 1,
      textTruncated: false,
      header: {
        vendorInvoiceNumber: span(header.vendorInvoiceNumber ?? null),
        issuedOn: null,
        sellerName: span(header.sellerName ?? null),
        currency: span(header.currency),
        subtotal: span(header.subtotal),
        taxTotal: span(header.taxTotal),
        total: span(header.total),
        taxLines: (header.taxLines ?? []).map(([label, rate, amount]) => ({
          label: span(label),
          rate: span(rate),
          amount: span(amount),
        })),
      },
      lines: lines.map(([description, quantity, unitPrice, amount]) => ({
        description: span(description),
        quantity: span(quantity),
        unitPrice: span(unitPrice),
        amount: span(amount),
        period: null,
      })),
    },
  };
}

async function runReading(responses: InvoiceExtractionResponseV2[]) {
  const updateMany = jest.fn().mockResolvedValue({ count: 1 });
  const readings = new InvoiceReadingRepo({ purchaseInvoiceReading: { updateMany } } as unknown as PrismaService);
  jest.spyOn(readings, 'claimNext').mockResolvedValue(c6Row as InvoiceReadingRecord);
  const readInvoice = jest.fn();
  for (const response of responses) readInvoice.mockResolvedValueOnce(response);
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
  expect(readInvoice).toHaveBeenCalledTimes(responses.length);
  return finish.mock.calls[0][3];
}

function prefillOf(result: Awaited<ReturnType<typeof runReading>>) {
  return buildInvoicePrefill({
    result: result.fields!,
    textSource: result.textSource ?? 'PDF_TEXT',
    target: { kind: 'SUBSCRIPTION', subscriptionId: '00000000-0000-4000-8000-000000000020' },
    exchangeRate: { currency: 'USD', rate: '26000', rateDate: '2026-12-01' },
    cardFeeBp: 0,
    signConflict: signConflictOf({ fields: result.fields }),
    creditPaper: creditPaperOf({ fields: result.fields }),
  });
}

describe('second-pass invoice settling edge cases (VD-C6a..e)', () => {
  it('VD-C6a keeps pass 1 invoice number and takes VERIFIED sellerName from pass 2 when both invoice numbers are printed', async () => {
    const sourceText = [
      'Figma Inc.',
      'Invoice No: INV-1001',
      'Reference: INV-2002',
      'Currency: USD',
      'Subtotal 1,000.00',
      'Total 1,000.00',
    ].join('\n');
    const first = makeResponse(sourceText, {
      vendorInvoiceNumber: 'INV-1001',
      sellerName: null,
      currency: 'USD',
      subtotal: '1,000.00',
      taxTotal: null,
      total: '1,000.00',
    });
    const second = makeResponse(sourceText, {
      vendorInvoiceNumber: 'INV-2002',
      sellerName: 'Figma Inc.',
      currency: 'USD',
      subtotal: '1,000.00',
      taxTotal: null,
      total: '1,000.00',
    });
    const result = await runReading([first, second]);
    expect(result.fields?.fields.vendorInvoiceNumber).toEqual({ status: 'VERIFIED', value: 'INV-1001' });
    expect(result.fields?.fields.sellerName).toEqual({ status: 'VERIFIED', value: 'Figma Inc.' });
  });

  it('VD-C6b leaves netAmount empty with AMBIGUOUS when negative tax only appears in taxLines and subtotal is missing', async () => {
    const sourceText = ['Currency: USD', 'Tax credit (200.00)', 'Total 1,800.00'].join('\n');
    const pass = makeResponse(sourceText, {
      currency: 'USD',
      subtotal: null,
      taxTotal: null,
      total: '1,800.00',
      taxLines: [['Tax credit', null, '(200.00)']],
    });
    const result = await runReading([pass, pass]);
    expect(signConflictOf({ fields: result.fields })).toBe(false);
    expect(result.fields?.fields.taxTotal?.value).toBeNull();
    expect(result.fields?.taxLines?.[0]?.amount).toEqual({ status: 'VERIFIED', value: '-200' });

    const prefill = prefillOf(result);
    expect(prefill.body.netAmount).toBeUndefined();
    expect(prefill.cells.netAmount.reasons).toContain('AMBIGUOUS');
  });

  it('VD-C6c chooses pass 2 without signConflict when only a taxLine is negative and fills pass 1 ambiguous cells', async () => {
    const sourceText = ['Currency: USD', 'Subtotal 2,000.00', 'Tax credit (200.00)', 'Total 1,800.00'].join('\n');
    const first = makeResponse(sourceText, {
      currency: 'USD',
      subtotal: '2,000.00',
      taxTotal: null,
      total: '1,800.00',
      taxLines: [['Tax credit', null, '200.00']],
    });
    const second = makeResponse(sourceText, {
      currency: 'USD',
      subtotal: '2,000.00',
      taxTotal: null,
      total: '1,800.00',
      taxLines: [['Tax credit', null, '(200.00)']],
    });
    const result = await runReading([first, second]);
    expect(signConflictOf({ fields: result.fields })).toBe(false);
    expect(result.fields?.taxLines?.[0]?.amount).toEqual({ status: 'VERIFIED', value: '-200' });
  });

  it('VD-C6d chooses pass 2 when a non-ambiguous cell is missing in both passes and pass 2 fills all ambiguous cells', async () => {
    const sourceText = ['Currency: USD', 'Subtotal 2,000.00', 'Total (2,200.00)'].join('\n');
    const first = makeResponse(sourceText, {
      currency: 'USD',
      subtotal: '2,000.00',
      taxTotal: null,
      total: '2,200.00',
    });
    const second = makeResponse(sourceText, {
      currency: 'USD',
      subtotal: '2,000.00',
      taxTotal: null,
      total: '(2,200.00)',
    });
    const result = await runReading([first, second]);
    expect(signConflictOf({ fields: result.fields })).toBe(false);
    expect(result.fields?.fields.taxTotal).toEqual({ status: 'NOT_FOUND', value: null });
    expect(result.fields?.fields.total).toEqual({ status: 'VERIFIED', value: '-2200' });
  });

  it('VD-C6e leaves netAmount empty with AMBIGUOUS and keeps pass 2 invoice number when both passes have signConflict', async () => {
    const sourceText = ['Invoice No: INV-9001', 'Currency: USD', 'Subtotal 2,000.00', 'Total (2,200.00)'].join('\n');
    const first = makeResponse(sourceText, {
      vendorInvoiceNumber: null,
      currency: 'USD',
      subtotal: '2,000.00',
      taxTotal: null,
      total: '2,200.00',
    });
    const second = makeResponse(sourceText, {
      vendorInvoiceNumber: 'INV-9001',
      currency: 'USD',
      subtotal: '2,000.00',
      taxTotal: null,
      total: '2,200.00',
    });
    const result = await runReading([first, second]);
    expect(signConflictOf({ fields: result.fields })).toBe(true);
    expect(result.fields?.fields.vendorInvoiceNumber).toEqual({ status: 'VERIFIED', value: 'INV-9001' });

    const prefill = prefillOf(result);
    expect(prefill.body.netAmount).toBeUndefined();
    expect(prefill.cells.netAmount.reasons).toContain('AMBIGUOUS');
  });
});
