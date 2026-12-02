import type { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { AccountRateLimiter } from '../../../infrastructure/security/account-rate-limit';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { CatalogApi } from '../../catalog/public/catalog.api';
import type { AiServiceClients } from '../ai-service/ai-service-clients.service';
import type { InvoiceReadingRepo } from '../invocation/invoice-reading.repo';
import type { InvoiceReadingRunService } from './invoice-reading-run.service';
import { InvoiceReadingBodyDto } from './invoice-reading.dto';
import { InvoiceReadingService } from './invoice-reading.service';
import { emptyInvoice } from './invoice-span.policy';
import { fieldsOf, targetOf } from './invoice-reading.types';

const actor = { appUserId: 'it' } as AuthenticatedPrincipal;
const input = { documentId: 'document', kind: 'REQUEST' as const };

function setup() {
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
    } as unknown as InvoiceReadingRepo,
    { consume } as unknown as AccountRateLimiter,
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
    findLive.mockResolvedValue({ id: 'old', status: 'COMPLETED' });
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
    findLive.mockResolvedValue({
      id: 'old',
      status: 'COMPLETED',
      organizationId: 'org',
      kind: 'REQUEST',
      fields: emptyInvoice(),
    });
    await expect(
      service.create(actor, { ...input, kind: 'SUBSCRIPTION', subscriptionId: 'new-subscription' }),
    ).resolves.toEqual({ readingId: 'old', status: 'COMPLETED' });
    expect(addSubscriptionSuggestions).toHaveBeenCalledWith(
      'org',
      'new-subscription',
      emptyInvoice(),
      expect.anything(),
    );
    expect(retargetCompleted).toHaveBeenCalledWith(expect.anything(), 'old', 'SUBSCRIPTION', {
      ...emptyInvoice(),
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
});
