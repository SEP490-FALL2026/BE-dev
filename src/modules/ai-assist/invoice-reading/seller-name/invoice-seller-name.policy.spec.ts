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
import { signConflictOf } from '../invoice-reading.types';
import { sellerNameField } from './invoice-seller-name.policy';

describe('sellerNameField (H2)', () => {
  it('verifies a verbatim seller name from PDF_TEXT', () => {
    expect(sellerNameField({ text: 'Figma, Inc.' }, 'Seller: Figma, Inc.\nTotal: 100', 'PDF_TEXT')).toEqual({
      status: 'VERIFIED',
      value: 'Figma, Inc.',
    });
  });

  it('flags non-verbatim seller name as NEEDS_CHECK NOT_VERBATIM', () => {
    expect(sellerNameField({ text: 'Canva Pty Ltd' }, 'Seller: Figma, Inc.', 'PDF_TEXT')).toEqual({
      status: 'NEEDS_CHECK',
      value: null,
      reason: 'NOT_VERBATIM',
    });
  });

  it('returns NOT_FOUND when AI did not return a seller name', () => {
    expect(sellerNameField(null, 'Seller: Figma, Inc.', 'PDF_TEXT')).toEqual({
      status: 'NOT_FOUND',
      value: null,
    });
  });

  it('downgrades verbatim OCR seller name to NEEDS_CHECK OCR', () => {
    expect(sellerNameField({ text: 'Figma, Inc.' }, 'Seller: Figma, Inc.', 'OCR')).toEqual({
      status: 'NEEDS_CHECK',
      value: 'Figma, Inc.',
      reason: 'OCR',
    });
  });
});

const baseResponse = invoiceExtractionResponseV2Schema.parse(
  JSON.parse(readFileSync('test/fixtures/ai-contract-v2/invoice.response.ok.json', 'utf8')),
);
const readingRow = {
  id: 'row-a2',
  organizationId: 'org',
  providerMode: 'MODEL',
  documentId: 'document',
  requestedByAppUserId: 'account',
};

function makePassResponse(overrides: {
  sourceText?: string;
  sellerName: { text: string } | null;
  vendorInvoiceNumber?: { text: string } | null;
  textSource?: InvoiceTextSource;
}): InvoiceExtractionResponseV2 {
  return {
    ...baseResponse,
    schemaVersion: 'inv-schema-v2',
    textSource: overrides.textSource ?? 'PDF_TEXT',
    parsed: {
      sourceText:
        overrides.sourceText ??
        'Seller: Figma, Inc.\nInvoice: INV-EN-42\nCurrency: USD\nFigma Seat 1 1,200.00 1,200.00\nTotal 1,200.00',
      pageCount: 1,
      textTruncated: false,
      header: {
        vendorInvoiceNumber: overrides.vendorInvoiceNumber ?? null,
        issuedOn: null,
        sellerName: overrides.sellerName,
        currency: { text: 'USD' },
        subtotal: { text: '1,200.00' },
        taxTotal: null,
        total: { text: '1,200.00' },
        taxLines: [],
      },
      lines: [
        {
          description: { text: 'Figma Seat' },
          quantity: { text: '1' },
          unitPrice: { text: '1,200.00' },
          amount: { text: '1,200.00' },
          period: null,
        },
      ],
    },
  };
}

async function runTwoPasses(first: InvoiceExtractionResponseV2, second: InvoiceExtractionResponseV2) {
  const updateMany = jest.fn().mockResolvedValue({ count: 1 });
  const readings = new InvoiceReadingRepo({ purchaseInvoiceReading: { updateMany } } as unknown as PrismaService);
  jest.spyOn(readings, 'claimNext').mockResolvedValue(readingRow as InvoiceReadingRecord);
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

describe('second-pass sellerName preservation (A2)', () => {
  it('VD-A2a keeps VERIFIED sellerName from pass 1 when pass 2 returns null, while keeping pass 2 other fields', async () => {
    const first = makePassResponse({ sellerName: { text: 'Figma, Inc.' }, vendorInvoiceNumber: null });
    const second = makePassResponse({ sellerName: null, vendorInvoiceNumber: { text: 'INV-EN-42' } });
    const result = await runTwoPasses(first, second);
    expect(result.fields?.fields.sellerName).toEqual({ status: 'VERIFIED', value: 'Figma, Inc.' });
    expect(result.fields?.fields.vendorInvoiceNumber).toEqual({ status: 'VERIFIED', value: 'INV-EN-42' });
  });

  it('VD-A2b keeps VERIFIED sellerName from pass 1 when pass 2 returns a non-verbatim sellerName', async () => {
    const first = makePassResponse({ sellerName: { text: 'Figma, Inc.' }, vendorInvoiceNumber: null });
    const second = makePassResponse({
      sellerName: { text: 'Figma Ireland' },
      vendorInvoiceNumber: { text: 'INV-EN-42' },
    });
    const result = await runTwoPasses(first, second);
    expect(result.fields?.fields.sellerName).toEqual({ status: 'VERIFIED', value: 'Figma, Inc.' });
    expect(result.fields?.fields.vendorInvoiceNumber).toEqual({ status: 'VERIFIED', value: 'INV-EN-42' });
  });

  it('VD-A2c uses the selected pass sellerName when both passes return VERIFIED seller names (D01-1)', async () => {
    const sourceText =
      'Seller: Figma, Inc. / Figma Europe Ltd\nInvoice: INV-EN-42\nCurrency: USD\nFigma Seat 1 1,200.00 1,200.00\nTotal 1,200.00';
    const first = makePassResponse({ sourceText, sellerName: { text: 'Figma, Inc.' }, vendorInvoiceNumber: null });
    const second = makePassResponse({
      sourceText,
      sellerName: { text: 'Figma Europe Ltd' },
      vendorInvoiceNumber: { text: 'INV-EN-42' },
    });
    const result = await runTwoPasses(first, second);
    expect(result.fields?.fields.sellerName).toEqual({ status: 'VERIFIED', value: 'Figma Europe Ltd' });
    expect(result.fields?.fields.vendorInvoiceNumber).toEqual({ status: 'VERIFIED', value: 'INV-EN-42' });
  });

  it('VD-A2d does not preserve an OCR NEEDS_CHECK sellerName from pass 1 when pass 2 has no sellerName', async () => {
    const first = makePassResponse({
      sellerName: { text: 'Figma, Inc.' },
      vendorInvoiceNumber: null,
      textSource: 'OCR',
    });
    const second = makePassResponse({
      sellerName: null,
      vendorInvoiceNumber: { text: 'INV-EN-42' },
      textSource: 'OCR',
    });
    const result = await runTwoPasses(first, second);
    expect(result.fields?.fields.sellerName).toEqual({ status: 'NOT_FOUND', value: null });
    expect(result.fields?.fields.vendorInvoiceNumber).toEqual({
      status: 'NEEDS_CHECK',
      value: 'INV-EN-42',
      reason: 'OCR',
    });
  });

  it('VD-C2a takes VERIFIED sellerName from pass 2 when pass 1 is kept for signConflict without a sellerName', async () => {
    const sourceText = 'From: Figma, Inc.\nCurrency: USD\nSubtotal 2,000.00\nTotal (2,200.00)';
    const first: InvoiceExtractionResponseV2 = {
      ...baseResponse,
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
        header: { ...first.parsed!.header, sellerName: { text: 'Figma, Inc.' }, total: null },
      },
    };
    const result = await runTwoPasses(first, second);
    expect(signConflictOf({ fields: result.fields })).toBe(true);
    expect(result.fields?.fields.sellerName).toEqual({ status: 'VERIFIED', value: 'Figma, Inc.' });
  });

  it('VD-C2b does not copy pass-1 PDF_TEXT VERIFIED sellerName when pass 2 OCR without sellerName is chosen', async () => {
    const first = makePassResponse({
      sellerName: { text: 'Figma, Inc.' },
      vendorInvoiceNumber: null,
      textSource: 'PDF_TEXT',
    });
    const second = makePassResponse({
      sellerName: null,
      vendorInvoiceNumber: { text: 'INV-EN-42' },
      textSource: 'OCR',
    });
    const result = await runTwoPasses(first, second);
    expect(result.textSource).toBe('OCR');
    expect(result.fields?.fields.sellerName).toEqual({ status: 'NOT_FOUND', value: null });
    expect(result.fields?.fields.vendorInvoiceNumber).toEqual({
      status: 'NEEDS_CHECK',
      value: 'INV-EN-42',
      reason: 'OCR',
    });
  });
});
