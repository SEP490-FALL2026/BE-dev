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
import { buildInvoicePrefill } from './invoice-prefill.policy';

const baseV2 = invoiceExtractionResponseV2Schema.parse(
  JSON.parse(readFileSync('test/fixtures/ai-contract-v2/invoice.response.ok.json', 'utf8')),
);
const c3Row = {
  id: 'row-c3',
  organizationId: 'org',
  providerMode: 'MODEL',
  documentId: 'document',
  requestedByAppUserId: 'account',
};
const span = (text: string | null) => (text === null ? null : { text });

function makeResponse(
  sourceText: string,
  header: { subtotal: string | null; taxTotal: string | null; total: string | null },
): InvoiceExtractionResponseV2 {
  return {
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
        subtotal: span(header.subtotal),
        taxTotal: span(header.taxTotal),
        total: span(header.total),
        taxLines: [],
      },
      lines: [],
    },
  };
}

async function runAndPrefill(response: InvoiceExtractionResponseV2) {
  const updateMany = jest.fn().mockResolvedValue({ count: 1 });
  const readings = new InvoiceReadingRepo({ purchaseInvoiceReading: { updateMany } } as unknown as PrismaService);
  jest.spyOn(readings, 'claimNext').mockResolvedValue(c3Row as InvoiceReadingRecord);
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
  const result = finish.mock.calls[0][3];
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

describe('negative tax without subtotal (C3, D01-4)', () => {
  it('VD-C3a leaves netAmount empty and missing with AMBIGUOUS when tax is negative and subtotal is missing', async () => {
    const prefill = await runAndPrefill(
      makeResponse('Currency: USD\nSubtotal 200.00\nTax -20.00\nTotal 180.00', {
        subtotal: null,
        taxTotal: '-20.00',
        total: '180.00',
      }),
    );
    expect(prefill.body.netAmount).toBeUndefined();
    expect(prefill.missing).toContain('netAmount');
    expect(prefill.cells.netAmount.reasons).toContain('AMBIGUOUS');
  });

  it('VD-C3b prefills netAmount from subtotal when tax is negative and all three totals are present', async () => {
    const prefill = await runAndPrefill(
      makeResponse('Currency: USD\nSubtotal 200.00\nTax -20.00\nTotal 180.00', {
        subtotal: '200.00',
        taxTotal: '-20.00',
        total: '180.00',
      }),
    );
    expect(prefill.body.netAmount).toEqual({ amount: '5200000' });
  });

  it('VD-C3c derives netAmount from total minus positive tax when subtotal is missing', async () => {
    const prefill = await runAndPrefill(
      makeResponse('Currency: USD\nSubtotal 200.00\nTax 20.00\nTotal 220.00', {
        subtotal: null,
        taxTotal: '20.00',
        total: '220.00',
      }),
    );
    expect(prefill.body.netAmount).toEqual({ amount: '5200000' });
  });
});
