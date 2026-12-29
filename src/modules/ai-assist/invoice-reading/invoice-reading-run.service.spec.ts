import { Logger } from '@nestjs/common';
import { readFileSync } from 'node:fs';
import { businessDateAt } from '../../../core/business-date';
import type { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { CatalogApi } from '../../catalog/public/catalog.api';
import type { SubscriptionPeriodApi } from '../../catalog/public/subscription-period.api';
import type { IdentityAccessApi } from '../../identity-access/public/identity-access.api';
import type { OperatingParametersApi } from '../../operating-parameters/public/operating-parameters.api';
import { invoiceExtractionResponseV2Schema } from '../ai-service/ai-contract-v2.types';
import { HttpAiServiceClient } from '../ai-service/ai-service-client.service';
import { AiServiceContextRejectedError } from '../ai-service/ai-service.errors';
import type { AiServiceClients } from '../ai-service/ai-service-clients.service';
import { InvoiceReadingRepo, type InvoiceReadingRecord } from '../invocation/invoice-reading.repo';
import type { ProviderModeService } from '../invocation/provider-mode.service';
import type { InvoiceReadingInvocationService } from './invoice-reading-invocation.service';
import { InvoiceReadingRunService } from './invoice-reading-run.service';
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

function setup(response = fixture, timeoutMs = 120_000, mediaType = 'application/pdf') {
  const updateMany = jest.fn().mockResolvedValue({ count: 1 });
  const readings = new InvoiceReadingRepo({ purchaseInvoiceReading: { updateMany } } as unknown as PrismaService);
  const claimNext = jest.spyOn(readings, 'claimNext').mockResolvedValue(row as InvoiceReadingRecord);
  const readInvoice = jest.fn().mockResolvedValue(response);
  const finish = jest.fn<void, Parameters<InvoiceReadingInvocationService['finish']>>();
  const today = jest.fn(() => Promise.resolve(businessDateAt(new Date(Date.now()), 'Asia/Ho_Chi_Minh')));
  const service = new InvoiceReadingRunService(
    {
      readPurchaseDocument: () =>
        Promise.resolve({
          organizationId: 'org',
          mediaType,
          sizeBytes: 5,
          readBytes: () => Promise.resolve(Buffer.from('%PDF-')),
        }),
    } as unknown as CatalogApi,
    {
      employeeIdsOfAccounts: () => Promise.resolve(new Map([['account', 'employee']])),
    } as unknown as IdentityAccessApi,
    { getValue: () => Promise.resolve('ON'), today } as unknown as OperatingParametersApi,
    { current: () => Promise.resolve('MODEL') } as unknown as ProviderModeService,
    readings,
    {
      forMode: () => ({ warmup: () => Promise.resolve(), readInvoice }),
      timeoutMs: () => timeoutMs,
    } as unknown as AiServiceClients,
    {
      expire: jest.fn(),
      admit: () => Promise.resolve('invocation'),
      finish,
    } as unknown as InvoiceReadingInvocationService,
    {} as SubscriptionPeriodApi,
  );
  return { service, readInvoice, finish, today, claimNext, updateMany };
}

describe('invoice reading worker', () => {
  it.each(['PDF_TEXT', 'OCR'] as const)(
    'does not suggest a subscription for an AMBIGUOUS description from %s',
    async (source) => {
      const service = new InvoiceReadingRunService(
        {
          getPlanSummaries: () => Promise.resolve([{ planId: 'plan', planName: 'Visio Plan 1' }]),
        } as unknown as CatalogApi,
        {} as IdentityAccessApi,
        {} as OperatingParametersApi,
        {} as ProviderModeService,
        {} as InvoiceReadingRepo,
        {} as AiServiceClients,
        {} as InvoiceReadingInvocationService,
        {
          linesOfSubscription: () =>
            Promise.resolve([{ id: 'line', planId: 'plan', organizationId: 'org', closedOn: null }]),
        } as unknown as SubscriptionPeriodApi,
      );
      const fields = emptyInvoice();
      fields.lines.push({
        description: { value: 'Visio Plan', status: 'NEEDS_CHECK', reason: 'AMBIGUOUS' },
        quantity: { value: '2', status: 'VERIFIED' },
        unitPrice: { value: '10', status: 'VERIFIED' },
        amount: { value: '20', status: 'VERIFIED' },
        period: { value: null, status: 'NOT_FOUND' },
      });
      await service.addSubscriptionSuggestions('org', 'sub', fields);
      expect(fields.lines[0].subscriptionLineId).toBeUndefined();

      fields.lines[0].description =
        source === 'OCR'
          ? { value: 'Visio Plan 1', status: 'NEEDS_CHECK', reason: 'OCR' }
          : { value: 'Visio Plan 1', status: 'VERIFIED' };
      await service.addSubscriptionSuggestions('org', 'sub', fields);
      expect(fields.lines[0].subscriptionLineId).toBe('line');
    },
  );
  it('records AI.PROVIDER_TIMEOUT when the invoice deadline aborts a hanging provider', async () => {
    const { service, readInvoice, finish } = setup(fixture, 10);
    const client = new HttpAiServiceClient(
      { baseUrl: 'http://ai.internal', token: 'test-token', timeoutMs: 5_000 },
      {
        fetch: (_url, { signal }) =>
          new Promise<Response>((_resolve, reject) => {
            signal?.addEventListener('abort', () => reject(signal.reason as Error));
          }),
      },
    );
    readInvoice.mockImplementation(client.readInvoice.bind(client));
    const keepAlive = setTimeout(() => undefined, 2_000);
    try {
      await expect(service.runOnce(new AbortController().signal)).resolves.toBe(true);
      expect(finish.mock.calls[0][3].outcome).toMatchObject({ status: 'FAILED', errorCode: 'AI.PROVIDER_TIMEOUT' });
    } finally {
      clearTimeout(keepAlive);
    }
  });

  it('fails queued model readings immediately while the circuit is open', async () => {
    const { service, claimNext, updateMany, readInvoice } = setup();
    claimNext.mockResolvedValueOnce(null);
    await expect(service.runWithOpenCircuit(new AbortController().signal)).resolves.toBe(false);
    expect(claimNext).toHaveBeenCalledWith('SIMULATED');
    expect(updateMany).toHaveBeenCalledWith({
      where: { providerMode: 'MODEL', status: 'PENDING' },
      data: { status: 'FAILED', errorCode: 'AI.PROVIDER_UNAVAILABLE', finishedAt: expect.any(Date) as Date },
    });
    expect(readInvoice).not.toHaveBeenCalled();
  });

  it.each(['image/png', 'image/jpeg', 'application/pdf'])(
    'keeps all OCR cells at NEEDS_CHECK for %s',
    async (mediaType) => {
      const response = { ...fixture, textSource: 'OCR' as const };
      const { service, readInvoice, finish } = setup(response, 120_000, mediaType);
      await expect(service.runOnce(new AbortController().signal)).resolves.toBe(true);
      expect(readInvoice).toHaveBeenLastCalledWith(
        expect.objectContaining({ document: { mediaType, contentBase64: 'JVBERi0=' } }),
        expect.any(AbortSignal),
      );
      const result = finish.mock.calls[0][3];
      expect(result).toMatchObject({
        state: 'COMPLETED',
        textSource: 'OCR',
        fields: { fields: { unitPriceOriginal: { status: 'NEEDS_CHECK', value: '12' } } },
      });
      expect(JSON.stringify(result.fields)).not.toContain('VERIFIED');
    },
  );

  it('fails closed when the provider omits OCR provenance for an image', async () => {
    const { service, finish } = setup(
      { ...fixture, schemaVersion: 'inv-schema-v1', textSource: undefined },
      120_000,
      'image/png',
    );
    await expect(service.runOnce(new AbortController().signal)).resolves.toBe(true);
    expect(finish.mock.calls[0][3]).toMatchObject({
      outcome: { errorCode: 'AI.OUTPUT_INVALID' },
      fields: { fields: { unitPriceOriginal: { status: 'NOT_FOUND', value: null } } },
    });
  });

  it('uses English for the verified USD golden extraction and verifies the original unit price', async () => {
    const { service, readInvoice, finish } = setup();
    await expect(service.runOnce(new AbortController().signal)).resolves.toBe(true);
    expect(readInvoice).toHaveBeenLastCalledWith(expect.objectContaining({ locale: 'en' }), expect.any(AbortSignal));
    expect(finish.mock.calls[0][3].fields?.fields.unitPriceOriginal).toEqual({ status: 'VERIFIED', value: '12' });
  });

  it('uses the organization date when UTC is still on the previous day', async () => {
    if (fixture.schemaVersion !== 'inv-schema-v1' || !fixture.parsed) throw new Error('expected v1 fixture');
    const parsed = fixture.parsed;
    const { service, finish, readInvoice } = setup({
      ...fixture,
      parsed: {
        ...parsed,
        sourceText: parsed.sourceText + ' 2026-12-01 VND',
        header: { ...parsed.header, currency: { text: 'VND' }, issuedOn: { text: '2026-12-01' } },
      },
    });
    const now = jest.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-11-30T18:00:00Z'));
    try {
      await service.runOnce(new AbortController().signal);
      expect(readInvoice).toHaveBeenCalledTimes(1);
      expect(readInvoice).toHaveBeenCalledWith(expect.objectContaining({ locale: 'vi' }), expect.any(AbortSignal));
      expect(finish.mock.calls[0][3].fields?.fields.issuedOn).toEqual({ status: 'VERIFIED', value: '2026-12-01' });
      expect(finish.mock.calls[0][3].fields?.checks).not.toContain('FUTURE_ISSUE_DATE');
    } finally {
      now.mockRestore();
    }
  });

  it('records AI.INTERNAL_ERROR and logs an operator line, not an Error object, when the service rejects the context', async () => {
    const { service, readInvoice, finish } = setup();
    readInvoice.mockRejectedValue(new AiServiceContextRejectedError(400, 'CONTEXT_INVALID'));
    const error = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    try {
      await expect(service.runOnce(new AbortController().signal)).resolves.toBe(true);
      expect(finish.mock.calls[0][3].outcome).toMatchObject({ status: 'FAILED', errorCode: 'AI.INTERNAL_ERROR' });
      expect(error).toHaveBeenCalledTimes(1);
      const [line, trace] = error.mock.calls[0] as [unknown, unknown];
      expect(line).toEqual(expect.stringContaining('status=400 code=CONTEXT_INVALID'));
      expect(line).toEqual(expect.stringContaining('AiServiceContextRejectedError'));
      expect(trace === undefined || typeof trace === 'string').toBe(true);
    } finally {
      error.mockRestore();
    }
  });

  it('does not call the model if loading the organization date fails', async () => {
    const { service, today, readInvoice } = setup();
    today.mockRejectedValueOnce(new Error('date unavailable'));
    await expect(service.runOnce(new AbortController().signal)).resolves.toBe(true);
    expect(readInvoice).not.toHaveBeenCalled();
  });

  it('suggests subscription lines by accent-folded containment and drops duplicate plan matches', async () => {
    const linesOfSubscription = jest.fn().mockResolvedValue([
      { id: 'line-1', organizationId: 'org', planId: 'plan-1', closedOn: null },
      { id: 'line-2', organizationId: 'org', planId: 'plan-2', closedOn: null },
    ]);
    const getPlanSummaries = jest.fn().mockResolvedValue([
      { planId: 'plan-1', planName: 'Gói Standard' },
      { planId: 'plan-2', planName: 'Visio' },
    ]);
    const service = new InvoiceReadingRunService(
      { getPlanSummaries } as unknown as CatalogApi,
      {} as unknown as IdentityAccessApi,
      {} as unknown as OperatingParametersApi,
      {} as unknown as ProviderModeService,
      {} as unknown as InvoiceReadingRepo,
      {} as unknown as AiServiceClients,
      {} as unknown as InvoiceReadingInvocationService,
      { linesOfSubscription } as unknown as SubscriptionPeriodApi,
    );
    const fields = {
      fields: {
        vendorInvoiceNumber: { status: 'NOT_FOUND', value: null },
        issuedOn: { status: 'NOT_FOUND', value: null },
        servicePeriodMonth: { status: 'NOT_FOUND', value: null },
        quantity: { status: 'NOT_FOUND', value: null },
        unitPriceOriginal: { status: 'NOT_FOUND', value: null },
        currency: { status: 'NOT_FOUND', value: null },
        netAmount: { status: 'NOT_FOUND', value: null },
        taxTotal: { status: 'NOT_FOUND', value: null },
        deductibleTax: { status: 'MANUAL_ONLY', value: null },
        nonDeductibleTax: { status: 'MANUAL_ONLY', value: null },
        paymentSource: { status: 'MANUAL_ONLY', value: null },
      },
      lines: [
        {
          description: { status: 'VERIFIED', value: 'Phi Goi Standard (10 seats)' },
          quantity: { status: 'VERIFIED', value: '10' },
          unitPrice: { status: 'VERIFIED', value: '12' },
          amount: { status: 'VERIFIED', value: '120' },
          period: { status: 'NOT_FOUND', value: null },
        },
        {
          description: { status: 'VERIFIED', value: 'Visio Plan 1' },
          quantity: { status: 'VERIFIED', value: '2' },
          unitPrice: { status: 'VERIFIED', value: '5' },
          amount: { status: 'VERIFIED', value: '10' },
          period: { status: 'NOT_FOUND', value: null },
        },
        {
          description: { status: 'VERIFIED', value: 'Visio extra seat' },
          quantity: { status: 'VERIFIED', value: '1' },
          unitPrice: { status: 'VERIFIED', value: '5' },
          amount: { status: 'VERIFIED', value: '5' },
          period: { status: 'NOT_FOUND', value: null },
        },
        {
          description: { status: 'VERIFIED', value: 'Goi Standard credit' },
          quantity: { status: 'NOT_FOUND', value: null },
          unitPrice: { status: 'NOT_FOUND', value: null },
          amount: { status: 'VERIFIED', value: '-12' },
          period: { status: 'NOT_FOUND', value: null },
        },
      ],
      taxLines: [],
      checks: [],
      textTruncated: false,
    } as Parameters<InvoiceReadingRunService['addSubscriptionSuggestions']>[2];

    await service.addSubscriptionSuggestions('org', 'sub-1', fields);
    expect(fields.lines[0].subscriptionLineId).toBe('line-1');
    expect(fields.lines[1].subscriptionLineId).toBeUndefined();
    expect(fields.lines[2].subscriptionLineId).toBeUndefined();
    expect(fields.lines[3].subscriptionLineId).toBeUndefined();
  });

  it('dedupes subscriptionLineId only across PLAN lines so PLAN + PRORATION both keep suggestions (M-8)', async () => {
    const linesOfSubscription = jest
      .fn()
      .mockResolvedValue([{ id: 'line-slack', organizationId: 'org', planId: 'plan-slack', closedOn: null }]);
    const getPlanSummaries = jest.fn().mockResolvedValue([{ planId: 'plan-slack', planName: 'Slack Pro' }]);
    const service = new InvoiceReadingRunService(
      { getPlanSummaries } as unknown as CatalogApi,
      {} as unknown as IdentityAccessApi,
      {} as unknown as OperatingParametersApi,
      {} as unknown as ProviderModeService,
      {} as unknown as InvoiceReadingRepo,
      {} as unknown as AiServiceClients,
      {} as unknown as InvoiceReadingInvocationService,
      { linesOfSubscription } as unknown as SubscriptionPeriodApi,
    );

    const fields = {
      fields: {
        netAmount: { status: 'VERIFIED', value: '100' },
        subtotal: { status: 'VERIFIED', value: '100' },
        taxTotal: { status: 'NOT_FOUND', value: null },
        total: { status: 'VERIFIED', value: '100' },
      },
      lines: [
        {
          description: { status: 'VERIFIED', value: 'Slack Pro' },
          quantity: { status: 'VERIFIED', value: '10' },
          unitPrice: { status: 'VERIFIED', value: '8.75' },
          amount: { status: 'VERIFIED', value: '87.50' },
          period: { status: 'VERIFIED', value: '2026-12' },
        },
        {
          description: { status: 'VERIFIED', value: 'Slack Pro (prorated)' },
          quantity: { status: 'VERIFIED', value: '1' },
          unitPrice: { status: 'NOT_FOUND', value: null },
          amount: { status: 'VERIFIED', value: '12.50' },
          period: { status: 'VERIFIED', value: '2026-12' },
        },
        {
          description: { status: 'VERIFIED', value: 'Slack Pro storage 5 GB' },
          quantity: { status: 'VERIFIED', value: '5' },
          unitPrice: { status: 'VERIFIED', value: '1' },
          amount: { status: 'VERIFIED', value: '5' },
          period: { status: 'VERIFIED', value: '2026-12' },
        },
      ],
      taxLines: [],
      checks: [],
      textTruncated: false,
    } as unknown as Parameters<InvoiceReadingRunService['addSubscriptionSuggestions']>[2];

    await service.addSubscriptionSuggestions('org', 'sub-1', fields);
    expect(fields.lines[0].subscriptionLineId).toBe('line-slack');
    expect(fields.lines[1].subscriptionLineId).toBe('line-slack');
    expect(fields.lines[2].subscriptionLineId).toBeUndefined();
  });

  it('VD-F6f calls readInvoice once with locale vi for VD-F6c2 measurement specs', async () => {
    if (fixture.schemaVersion !== 'inv-schema-v1' || !fixture.parsed) throw new Error('expected v1 fixture');
    const sourceText =
      'Gói A 2 1.200.000 2.400.000\nTham chiếu USD\nCPU (GHz) 2.50\nRAM (GB) 8.00\nStorage (GB) 50.00\nMàn hình (inch) 27.00';
    const { service, readInvoice } = setup({
      ...fixture,
      parsed: {
        ...fixture.parsed,
        sourceText,
        header: { ...fixture.parsed.header, currency: null },
        lines: [],
      },
    });
    await expect(service.runOnce(new AbortController().signal)).resolves.toBe(true);
    expect(readInvoice).toHaveBeenCalledTimes(1);
    expect(readInvoice).toHaveBeenCalledWith(expect.objectContaining({ locale: 'vi' }), expect.any(AbortSignal));
  });

  it.each([
    ['01 Zentrix Pro', 'Mô tả SL Đơn giá Thành tiền\n01 Zentrix Pro 2 100,000 200,000', null],
    [
      'Zentrix Pro (Tháng 11/2026)',
      'Mô tả SL Đơn giá Thành tiền\nZentrix Pro (Tháng 11/2026) 2 100,000 200,000\n11/2026',
      '11/2026',
    ],
    ['Zentrix Pro (Tháng 11/2026)', 'Mô tả SL Đơn giá Thành tiền\nZentrix Pro (Tháng 11/2026) 2 100,000 200,000', null],
  ])(
    'VD-7a keeps subscription suggestion for rule 2/3 cleaned description: %s (%s)',
    async (desc, sourceText, period) => {
      const service = new InvoiceReadingRunService(
        {
          getPlanSummaries: () => Promise.resolve([{ planId: 'plan-z', planName: 'Zentrix Pro' }]),
        } as unknown as CatalogApi,
        {} as IdentityAccessApi,
        {} as OperatingParametersApi,
        {} as ProviderModeService,
        {} as InvoiceReadingRepo,
        {} as AiServiceClients,
        {} as InvoiceReadingInvocationService,
        {
          linesOfSubscription: () =>
            Promise.resolve([{ id: 'line-z', planId: 'plan-z', organizationId: 'org', closedOn: null }]),
        } as unknown as SubscriptionPeriodApi,
      );
      const mapped = mapInvoice(
        {
          sourceText,
          pageCount: 1,
          textTruncated: false,
          header: {
            vendorInvoiceNumber: null,
            issuedOn: null,
            sellerName: null,
            currency: null,
            subtotal: null,
            taxTotal: null,
            total: null,
          },
          lines: [
            {
              description: { text: desc },
              quantity: { text: '2' },
              unitPrice: { text: '100,000' },
              amount: { text: '200,000' },
              period: period ? { text: period } : null,
            },
          ],
        },
        'en',
        '2026-12-15',
      );
      await service.addSubscriptionSuggestions('org', 'sub-z', mapped);
      expect(mapped.lines[0].subscriptionLineId).toBe('line-z');
      expect(mapped.lines[0].description.status).toBe('NEEDS_CHECK');
      expect(mapped.lines[0].description.reason).toBeUndefined();
    },
  );

  it('D6-K #120 keeps pass 1 result if re-reading AI_ENABLED fails before pass 2', async () => {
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
    const readInvoice = jest.fn().mockResolvedValue(usdEnFixture);
    const getValue = jest
      .fn()
      .mockResolvedValueOnce('ON')
      .mockResolvedValueOnce('ON')
      .mockRejectedValueOnce(new Error('db-blip'));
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
      { getValue, today: () => Promise.resolve('2026-12-18') } as unknown as OperatingParametersApi,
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
    expect(finish.mock.calls[0][3]).toMatchObject({ state: 'COMPLETED' });
  });
});
