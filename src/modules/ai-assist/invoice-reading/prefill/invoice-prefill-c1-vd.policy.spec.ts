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
const c1Row = {
  id: 'row-c1',
  organizationId: 'org',
  providerMode: 'MODEL',
  documentId: 'document',
  requestedByAppUserId: 'account',
};
const span = (text: string | null) => (text === null ? null : { text });

function makeResponse(
  sourceText: string,
  header: {
    currency: string | null;
    subtotal: string | null;
    taxTotal: string | null;
    total: string | null;
    sellerName?: string | null;
  },
  lines: Array<[string, string | null, string | null, string | null]>,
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
        vendorInvoiceNumber: null,
        issuedOn: null,
        sellerName: span(header.sellerName ?? null),
        currency: span(header.currency),
        subtotal: span(header.subtotal),
        taxTotal: span(header.taxTotal),
        total: span(header.total),
        taxLines: [],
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
  jest.spyOn(readings, 'claimNext').mockResolvedValue(c1Row as InvoiceReadingRecord);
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

describe('second-pass signConflict settling (C1, D01-3)', () => {
  it('VD-C1a reads an English discount invoice cleanly when both passes return identical unsigned discount amounts', async () => {
    const sourceText = [
      'Currency: USD',
      'Figma Seat 10 200.00 2,000.00',
      'Discount 1 (500.00) (500.00)',
      'Subtotal 1,500.00',
      'Tax 150.00',
      'Total 1,650.00',
    ].join('\n');
    const pass = makeResponse(
      sourceText,
      { currency: 'USD', subtotal: '1,500.00', taxTotal: '150.00', total: '1,650.00' },
      [
        ['Figma Seat', '10', '200.00', '2,000.00'],
        ['Discount', '1', '500.00', '500.00'],
      ],
    );
    const result = await runReading([pass, pass]);
    expect(signConflictOf({ fields: result.fields })).toBe(false);
    expect(result.fields?.fields.total).toEqual({ status: 'VERIFIED', value: '1650' });
    expect(result.fields?.lines[1].amount).toEqual({ status: 'VERIFIED', value: '-500' });

    const prefill = prefillOf(result);
    expect(prefill.body.netAmount).toEqual({ amount: '39000000' });
    expect(prefill.body.quantity).toBe(10);
  });

  it('VD-C1b keeps signConflict and empty netAmount when pass 2 has negative tax but still drops ambiguous total', async () => {
    const sourceText = ['Currency: USD', 'Subtotal 2,000.00', 'Tax credit (200.00)', 'Total (2,200.00)'].join('\n');
    const first = makeResponse(
      sourceText,
      { currency: 'USD', subtotal: '2,000.00', taxTotal: '200.00', total: '2,200.00' },
      [],
    );
    const second = makeResponse(
      sourceText,
      { currency: 'USD', subtotal: '2,000.00', taxTotal: '(200.00)', total: null },
      [],
    );
    const result = await runReading([first, second]);
    expect(signConflictOf({ fields: result.fields })).toBe(true);

    const prefill = prefillOf(result);
    expect(prefill.body.netAmount).toBeUndefined();
    expect(prefill.cells.netAmount.reasons).toContain('AMBIGUOUS');
  });

  it('VD-C1c keeps signConflict and empty netAmount when pass 2 misreads total as positive 2,000.00', async () => {
    const sourceText = 'Currency: USD\nSubtotal 2,000.00\nTotal (2,200.00)';
    const first = makeResponse(
      sourceText,
      { currency: 'USD', subtotal: '2,000.00', taxTotal: null, total: '2,200.00' },
      [],
    );
    const second = makeResponse(
      sourceText,
      { currency: 'USD', subtotal: '2,000.00', taxTotal: null, total: '2,000.00' },
      [],
    );
    const result = await runReading([first, second]);
    expect(signConflictOf({ fields: result.fields })).toBe(true);

    const prefill = prefillOf(result);
    expect(prefill.body.netAmount).toBeUndefined();
    expect(prefill.cells.netAmount.reasons).toContain('AMBIGUOUS');
  });

  it('VD-C1d does not trigger signConflict on a single-pass VND invoice carrying a parenthesized USD unit price', async () => {
    const sourceText = [
      'Đơn vị tiền: VND',
      'Slack Pro 10 1.250.000 (50.00 USD) 12.500.000',
      'Cộng 12.500.000',
      'Thuế 1.250.000',
      'Tổng 13.750.000',
    ].join('\n');
    const first = makeResponse(
      sourceText,
      { currency: 'VND', subtotal: '12.500.000', taxTotal: '1.250.000', total: '13.750.000' },
      [['Slack Pro', '10', '50.00', '12.500.000']],
    );
    const result = await runReading([first]);
    expect(signConflictOf({ fields: result.fields })).toBe(false);

    const prefill = prefillOf(result);
    expect(prefill.body.netAmount).toEqual({ amount: '12500000' });
  });

  it('VD-C1e accepts pass 2 on an OCR credit note when pass 2 resolves negative totals even at NEEDS_CHECK', async () => {
    const sourceText = [
      'CREDIT NOTE',
      'Currency: USD',
      'Figma Seat 1 (2,000.00) (2,000.00)',
      'Subtotal (2,000.00)',
      'Tax (200.00)',
      'Total (2,200.00)',
    ].join('\n');
    const first = makeResponse(
      sourceText,
      { currency: 'USD', subtotal: '2,000.00', taxTotal: null, total: '2,200.00' },
      [],
      'OCR',
    );
    const second = makeResponse(
      sourceText,
      { currency: 'USD', subtotal: '2,000.00', taxTotal: '200.00', total: '2,200.00' },
      [['Figma Seat', '1', '2,000.00', '2,000.00']],
      'OCR',
    );
    const result = await runReading([first, second]);
    expect(signConflictOf({ fields: result.fields })).toBe(false);
    expect(result.fields?.fields.total).toEqual({ status: 'NEEDS_CHECK', value: '-2200', reason: 'OCR' });

    const prefill = prefillOf(result);
    expect(prefill.body.netAmount).toBeUndefined();
    expect(prefill.cells.netAmount.reasons).toContain('CREDIT_NOTE');
  });

  it('VD-C1f accepts pass 2 when only a line-item discount is negative and resolves pass-1 ambiguous line cells', async () => {
    const sourceText = [
      'Currency: USD',
      'Discount 1 (500.00) (500.00)',
      'Figma Seat 10 200.00 2,000.00',
      'Subtotal 1,500.00',
      'Tax 150.00',
      'Total 1,650.00',
    ].join('\n');
    const first = makeResponse(
      sourceText,
      { currency: 'USD', subtotal: '1,500.00', taxTotal: '150.00', total: '1,650.00' },
      [['Discount', '1', '500.00', '500.00']],
    );
    const second = makeResponse(
      sourceText,
      { currency: 'USD', subtotal: '1,500.00', taxTotal: '150.00', total: '1,650.00' },
      [
        ['Discount', '1', '500.00', '500.00'],
        ['Figma Seat', '10', '200.00', '2,000.00'],
      ],
    );
    const result = await runReading([first, second]);
    expect(signConflictOf({ fields: result.fields })).toBe(false);
    expect(result.fields?.lines[0].amount).toEqual({ status: 'VERIFIED', value: '-500' });

    const prefill = prefillOf(result);
    expect(prefill.body.netAmount).toEqual({ amount: '39000000' });
    expect(prefill.body.quantity).toBe(10);
  });
});
