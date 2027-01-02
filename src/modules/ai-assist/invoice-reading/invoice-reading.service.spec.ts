import type { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { CatalogApi } from '../../catalog/public/catalog.api';
import type { AiServiceClients } from '../ai-service/ai-service-clients.service';
import type { InvoiceReadingRepo } from '../invocation/invoice-reading.repo';
import type { InvoiceReadingRunService } from './invoice-reading-run.service';
import { InvoiceReadingBodyDto } from './invoice-reading.dto';
import { InvoiceReadingService } from './invoice-reading.service';
import { InvoicePrefillService } from './prefill/invoice-prefill.service';
import { emptyInvoice, mapInvoice } from './invoice-span.policy';
import { invoiceReadingFieldsJson } from '../invocation/invocation-content.json';
import { fieldsOf, isEmptyReading, targetOf } from './invoice-reading.types';

const actor = { appUserId: 'it' } as AuthenticatedPrincipal;
const input = { documentId: 'document', kind: 'REQUEST' as const };

function setup(prefill?: InvoicePrefillService) {
  const readPurchaseDocument = jest.fn().mockResolvedValue({ sizeBytes: 8096, organizationId: 'org' });
  const findLive = jest.fn().mockResolvedValue(null);
  const findOwned = jest.fn().mockResolvedValue(null);
  const findRetry = jest.fn().mockResolvedValue(null);
  const consume = jest.fn().mockResolvedValue({ allowed: true });
  const insertPending = jest.fn().mockResolvedValue({ id: 'reading', status: 'PENDING' });
  const mode = jest.fn().mockResolvedValue('SIMULATED');
  const configured = jest.fn().mockReturnValue(true);
  const lockDocument = jest.fn();
  const retargetCompleted = jest.fn().mockResolvedValue({ id: 'old', status: 'COMPLETED' });
  const retireEmpty = jest.fn().mockResolvedValue(true);
  const addSubscriptionSuggestions = jest.fn();
  let transactionOpen = false;
  const consumeOutsideTransaction = (value: { allowed: boolean }) =>
    consume.mockImplementation(() => {
      expect(transactionOpen).toBe(false);
      return Promise.resolve(value);
    });
  const service = new InvoiceReadingService(
    { readPurchaseDocument } as unknown as CatalogApi,
    { mode, addSubscriptionSuggestions } as unknown as InvoiceReadingRunService,
    { forMode: () => ({ configured }) } as unknown as AiServiceClients,
    {
      findLive,
      findOwned,
      findRetry,
      insertPending,
      lockDocument,
      retarget: retargetCompleted,
      retireEmpty,
    } as unknown as InvoiceReadingRepo,
    { consume },
    {
      run: async (task: (client: object) => Promise<unknown>) => {
        transactionOpen = true;
        try {
          return await task({});
        } finally {
          transactionOpen = false;
        }
      },
    } as TransactionRunner,
    prefill,
  );
  return {
    service,
    readPurchaseDocument,
    mode,
    findLive,
    findOwned,
    findRetry,
    consume,
    insertPending,
    configured,
    lockDocument,
    consumeOutsideTransaction,
    addSubscriptionSuggestions,
    retargetCompleted,
    retireEmpty,
  };
}

describe('invoice reading admission', () => {
  it('checks document ownership before consuming quota', async () => {
    const { service, readPurchaseDocument, consume } = setup();
    readPurchaseDocument.mockResolvedValue(null);
    await expect(service.create(actor, input)).rejects.toMatchObject({ code: 'DOCUMENT_NOT_FOUND' });
    expect(consume).not.toHaveBeenCalled();
  });

  it('returns an existing reading without consuming quota', async () => {
    const { service, findLive, consume, insertPending } = setup();
    const withNumber = emptyInvoice();
    withNumber.fields.vendorInvoiceNumber = { status: 'VERIFIED', value: 'INV-1' };
    findLive.mockResolvedValue({ id: 'old', status: 'COMPLETED', errorCode: null, fields: withNumber });
    await expect(service.create(actor, input)).resolves.toEqual({ readingId: 'old', status: 'COMPLETED' });
    expect(consume).not.toHaveBeenCalled();
    expect(insertPending).not.toHaveBeenCalled();
  });

  it('checks the PDF size and switch before imposing a quota', async () => {
    const { service, readPurchaseDocument, mode, consume } = setup();
    readPurchaseDocument.mockResolvedValueOnce({ sizeBytes: 6 * 1024 * 1024 });
    await expect(service.create(actor, input)).rejects.toMatchObject({ code: 'FILE_TOO_LARGE' });
    mode.mockResolvedValue(null);
    await expect(service.create(actor, input)).rejects.toMatchObject({ name: 'AiDisabledError' });
    expect(consume).not.toHaveBeenCalled();
  });

  it('rejects rate-limited submissions before inserting a reading', async () => {
    const { service, consume, insertPending } = setup();
    consume.mockResolvedValue({ allowed: false, retryAfterMs: 1001 });
    await expect(service.create(actor, input)).rejects.toMatchObject({ code: 'RATE_LIMITED', retryAfterSeconds: 2 });
    expect(insertPending).not.toHaveBeenCalled();
  });

  it('starts a new first attempt and consumes quota outside transactions when no live reading exists', async () => {
    const { service, consume, consumeOutsideTransaction, insertPending } = setup();
    consumeOutsideTransaction({ allowed: true });
    await expect(service.create(actor, input)).resolves.toEqual({ readingId: 'reading', status: 'PENDING' });
    expect(consume).toHaveBeenCalledTimes(1);
    expect(insertPending).toHaveBeenCalledWith(
      expect.objectContaining({ documentId: input.documentId, attempt: 1 }),
      expect.anything(),
    );
  });

  it('does not lock a document or consume quota when MODEL is unconfigured', async () => {
    const { service, configured, mode, lockDocument, consume } = setup();
    mode.mockResolvedValue('MODEL');
    configured.mockReturnValue(false);
    await expect(service.create(actor, input)).rejects.toHaveProperty('name', 'AiProviderUnavailableError');
    expect(lockDocument).not.toHaveBeenCalled();
    expect(consume).not.toHaveBeenCalled();
  });

  it('retargets a completed reading with existing invoice fields and without consuming quota', async () => {
    const { service, findLive, consume, insertPending, addSubscriptionSuggestions, retargetCompleted } = setup();
    const withNumber = emptyInvoice();
    withNumber.fields.vendorInvoiceNumber = { status: 'VERIFIED', value: 'INV-1' };
    findLive.mockResolvedValue({
      id: 'old',
      status: 'COMPLETED',
      errorCode: null,
      organizationId: 'org',
      kind: 'REQUEST',
      fields: withNumber,
    });
    await expect(
      service.create(actor, { ...input, kind: 'SUBSCRIPTION', subscriptionId: 'new-subscription' }),
    ).resolves.toEqual({ readingId: 'old', status: 'COMPLETED' });
    expect(addSubscriptionSuggestions).toHaveBeenCalledWith('org', 'new-subscription', withNumber, expect.anything());
    expect(retargetCompleted).toHaveBeenCalledWith(expect.anything(), 'old', 'SUBSCRIPTION', {
      ...withNumber,
      subscriptionId: 'new-subscription',
    });
    expect(consume).not.toHaveBeenCalled();
    expect(insertPending).not.toHaveBeenCalled();
  });

  it('validates requestId and licenseLotId against kind while keeping subscriptionId backward-compatible', () => {
    const docId = '00000000-0000-4000-8000-000000000001';
    const otherId = '00000000-0000-4000-8000-000000000002';
    expect(
      InvoiceReadingBodyDto.schema.safeParse({ documentId: docId, kind: 'REQUEST', licenseLotId: otherId }).success,
    ).toBe(false);
    expect(
      InvoiceReadingBodyDto.schema.safeParse({ documentId: docId, kind: 'LICENSE_LOT', requestId: otherId }).success,
    ).toBe(false);
    expect(
      InvoiceReadingBodyDto.schema.safeParse({ documentId: docId, kind: 'REQUEST', subscriptionId: otherId }).success,
    ).toBe(true);
    expect(
      InvoiceReadingBodyDto.schema.safeParse({ documentId: docId, kind: 'REQUEST', requestId: otherId }).success,
    ).toBe(true);
    expect(
      InvoiceReadingBodyDto.schema.safeParse({ documentId: docId, kind: 'LICENSE_LOT', licenseLotId: otherId }).success,
    ).toBe(true);
  });

  it('extracts targetOf and strips requestId and licenseLotId in fieldsOf', () => {
    const base = emptyInvoice();
    const row = { kind: 'REQUEST', fields: { ...base, requestId: 'req-1' } } as unknown as Parameters<
      typeof targetOf
    >[0];
    expect(targetOf(row)).toEqual({ kind: 'REQUEST', requestId: 'req-1' });
    expect(fieldsOf(row)).toEqual(base);
    const lotRow = { kind: 'LICENSE_LOT', fields: { ...base, licenseLotId: 'lot-1' } } as unknown as Parameters<
      typeof targetOf
    >[0];
    expect(targetOf(lotRow)).toEqual({ kind: 'LICENSE_LOT', licenseLotId: 'lot-1' });
    expect(fieldsOf(lotRow)).toEqual(base);
  });

  it('keeps showing the original retry after a new submission of the same document', async () => {
    const { service, findOwned, findLive, findRetry } = setup();
    const original = { id: 'first', attempt: 1, status: 'FAILED', errorCode: 'AI.PROVIDER_TIMEOUT' };
    findOwned.mockResolvedValue(original);
    findLive.mockResolvedValue({ id: 'new', attempt: 1, status: 'PENDING', errorCode: null });
    findRetry.mockResolvedValue({ id: 'retry', attempt: 2, status: 'FAILED', errorCode: 'AI.INTERNAL_ERROR' });
    await expect(service.get(actor, original.id)).resolves.toMatchObject({
      reading: { id: original.id, status: 'FAILED', errorCode: 'AI.INTERNAL_ERROR' },
    });
    expect(findRetry).toHaveBeenCalledWith(original);
  });

  it('VD-5aq keeps the credit paper flag through storage, reading back and retargeting', async () => {
    const span = (text: string) => ({ text });
    const mapped = mapInvoice(
      {
        sourceText: 'CREDIT NOTE\nCurrency: VND\nTax 6.000\nTotal 66.000',
        pageCount: 1,
        textTruncated: false,
        header: {
          vendorInvoiceNumber: null,
          issuedOn: null,
          sellerName: null,
          currency: span('VND'),
          subtotal: null,
          taxTotal: span('6.000'),
          total: span('66.000'),
        },
        lines: [],
      },
      'vi',
      '2026-12-15',
    );
    const stored = invoiceReadingFieldsJson.decode(
      invoiceReadingFieldsJson.encode({ ...mapped, textSource: 'PDF_TEXT', requestId: 'req-1' }),
    )!;
    const compute = jest.fn().mockResolvedValue(null);
    const { service, findOwned, findLive, retargetCompleted } = setup({ compute } as unknown as InvoicePrefillService);
    const row = { id: 'reading-1', documentId: 'document', organizationId: 'org', kind: 'REQUEST', fields: stored };
    const completed = { ...row, status: 'COMPLETED', providerMode: 'MODEL', attempt: 1, errorCode: null };

    findOwned.mockResolvedValueOnce(completed);
    const { reading } = await service.get(actor, row.id);
    expect(reading.result).not.toBeNull();
    expect(reading.result).not.toHaveProperty('creditPaper');
    expect(compute).toHaveBeenCalledWith('org', expect.anything(), 'PDF_TEXT', expect.anything(), false, true);

    findLive.mockResolvedValue(completed);
    await service.create(actor, { documentId: 'document', kind: 'SUBSCRIPTION', subscriptionId: 'sub-1' });
    expect(retargetCompleted).toHaveBeenCalledWith(
      expect.anything(),
      row.id,
      'SUBSCRIPTION',
      expect.objectContaining({ creditPaper: true }),
    );
  });

  it('VD-5aq blocks money and tax prefill through InvoiceReadingService when persisted fields carry creditPaper', async () => {
    const prefillService = new InvoicePrefillService(
      {
        prefillContext: jest.fn().mockResolvedValue({
          targetPlanName: null,
          liveSubscriptionLineIds: [],
          earliestDuePeriod: null,
          numberTaken: false,
        }),
        targetExists: jest.fn().mockResolvedValue(true),
      } as never,
      { rateOn: jest.fn().mockResolvedValue(null) } as never,
      { getValue: jest.fn().mockResolvedValue(0) } as never,
    );
    const { service, findOwned } = setup(prefillService);
    const base = emptyInvoice();
    const fields = {
      ...base,
      fields: {
        ...base.fields,
        currency: { status: 'VERIFIED' as const, value: 'VND' },
        netAmount: { status: 'VERIFIED' as const, value: '100000' },
        subtotal: { status: 'VERIFIED' as const, value: '100000' },
        taxTotal: { status: 'VERIFIED' as const, value: '10000' },
        total: { status: 'VERIFIED' as const, value: '110000' },
      },
      textSource: 'PDF_TEXT' as const,
      requestId: 'req-1',
    };
    findOwned.mockResolvedValueOnce({
      id: 'reading-1',
      documentId: 'document',
      organizationId: 'org',
      kind: 'REQUEST',
      status: 'COMPLETED',
      providerMode: 'MODEL',
      attempt: 1,
      errorCode: null,
      fields: { ...fields, creditPaper: true },
    });

    const { reading } = await service.get(actor, 'reading-1');
    expect(reading.prefill?.body.netAmount).toBeUndefined();
    expect(reading.prefill?.body.nonDeductibleTax).toBeUndefined();
    expect(reading.prefill?.taxes).toEqual([]);
    expect(reading.prefill?.cells.netAmount.reasons).toEqual(['CREDIT_NOTE']);
    expect(reading.prefill?.cells.nonDeductibleTax.reasons).toEqual(['CREDIT_NOTE']);
  });

  it('VD-5e blocks money and tax prefill through InvoiceReadingService when persisted fields carry signConflict', async () => {
    const prefillService = new InvoicePrefillService(
      {
        prefillContext: jest.fn().mockResolvedValue({
          targetPlanName: null,
          liveSubscriptionLineIds: [],
          earliestDuePeriod: null,
          numberTaken: false,
        }),
        targetExists: jest.fn().mockResolvedValue(true),
      } as never,
      { rateOn: jest.fn().mockResolvedValue(null) } as never,
      { getValue: jest.fn().mockResolvedValue(0) } as never,
    );
    const { service, findOwned } = setup(prefillService);
    const base = emptyInvoice();
    const fields = {
      ...base,
      fields: {
        ...base.fields,
        currency: { status: 'VERIFIED' as const, value: 'VND' },
        netAmount: { status: 'NEEDS_CHECK' as const, value: null, reason: 'AMBIGUOUS' as const },
        subtotal: { status: 'NEEDS_CHECK' as const, value: null, reason: 'AMBIGUOUS' as const },
        taxTotal: { status: 'VERIFIED' as const, value: '10000' },
        total: { status: 'VERIFIED' as const, value: '110000' },
      },
      taxLines: [
        {
          label: { status: 'VERIFIED' as const, value: 'Thuế GTGT 10%' },
          rate: { status: 'VERIFIED' as const, value: '10' },
          amount: { status: 'VERIFIED' as const, value: '10000' },
        },
      ],
      textSource: 'PDF_TEXT' as const,
      requestId: 'req-1',
    };
    const row = {
      id: 'reading-1',
      documentId: 'document',
      organizationId: 'org',
      kind: 'REQUEST',
      status: 'COMPLETED',
      providerMode: 'MODEL',
      attempt: 1,
      errorCode: null,
    };

    findOwned.mockResolvedValueOnce({ ...row, fields: { ...fields, signConflict: true } });
    const blocked = await service.get(actor, row.id);
    expect(blocked.reading.prefill).not.toBeNull();
    expect(blocked.reading.result).not.toHaveProperty('signConflict');
    expect(blocked.reading.prefill?.body.netAmount).toBeUndefined();
    expect(blocked.reading.prefill?.body.deductibleTax).toBeUndefined();
    expect(blocked.reading.prefill?.body.nonDeductibleTax).toBeUndefined();
    expect(blocked.reading.prefill?.taxes).toEqual([]);
    expect(blocked.reading.prefill?.cells.netAmount.review).toBe('CHECK');
    expect(blocked.reading.prefill?.cells.deductibleTax.review).toBe('CHECK');
    expect(blocked.reading.prefill?.cells.nonDeductibleTax.review).toBe('CHECK');

    findOwned.mockResolvedValueOnce({ ...row, fields });
    const normal = await service.get(actor, row.id);
    expect(normal.reading.prefill?.body.netAmount).toEqual({ amount: '100000' });
    expect(normal.reading.prefill?.body.nonDeductibleTax).toEqual({ amount: '10000' });
    expect(normal.reading.prefill?.taxes).toHaveLength(1);
  });

  it('VD-S8a..d detects empty readings, retires after quota check, and keeps NOT_READABLE reusable', async () => {
    expect(isEmptyReading({ status: 'NOT_READABLE', errorCode: 'AI.OUTPUT_INVALID', fields: null })).toBe(false);
    expect(isEmptyReading({ status: 'COMPLETED', errorCode: null, fields: { invalid: true } })).toBe(true);
    const { service, findLive, retireEmpty, insertPending, consume } = setup();
    findLive.mockResolvedValue({
      id: 'old',
      status: 'COMPLETED',
      errorCode: 'AI.OUTPUT_INVALID',
      fields: emptyInvoice(),
    });
    consume.mockResolvedValueOnce({ allowed: false, retryAfterMs: 5000 });
    await expect(service.create(actor, input)).rejects.toMatchObject({ code: 'RATE_LIMITED' });
    expect(retireEmpty).not.toHaveBeenCalled();

    consume.mockResolvedValueOnce({ allowed: true });
    await expect(service.create(actor, input)).resolves.toEqual({ readingId: 'reading', status: 'PENDING' });
    expect(retireEmpty).toHaveBeenCalledWith(expect.anything(), 'old');
    expect(insertPending).toHaveBeenCalledTimes(1);
  });
});
