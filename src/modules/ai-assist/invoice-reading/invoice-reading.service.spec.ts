import type { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { AccountRateLimiter } from '../../../infrastructure/security/account-rate-limit';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { CatalogApi } from '../../catalog/public/catalog.api';
import type { AiServiceClients } from '../ai-service/ai-service-clients.service';
import type { InvoiceReadingRepo } from '../invocation/invoice-reading.repo';
import type { InvoiceReadingRunService } from './invoice-reading-run.service';
import { InvoiceReadingService } from './invoice-reading.service';

const actor = { appUserId: 'it' } as AuthenticatedPrincipal;
const input = { documentId: 'document', kind: 'REQUEST' as const };

function setup() {
  const readPurchaseDocument = jest.fn().mockResolvedValue({ sizeBytes: 8096, organizationId: 'org' });
  const findLive = jest.fn().mockResolvedValue(null);
  const findOwned = jest.fn().mockResolvedValue(null);
  const findRetry = jest.fn().mockResolvedValue(null);
  const latestFailed = jest.fn().mockResolvedValue(null);
  const consume = jest.fn().mockResolvedValue({ allowed: true });
  const insertPending = jest.fn().mockResolvedValue({ id: 'reading', status: 'PENDING' });
  const mode = jest.fn().mockResolvedValue('SIMULATED');
  const service = new InvoiceReadingService(
    { readPurchaseDocument } as unknown as CatalogApi,
    { mode } as unknown as InvoiceReadingRunService,
    { forMode: () => ({ configured: () => true }) } as unknown as AiServiceClients,
    {
      findLive,
      findOwned,
      findRetry,
      latestFailed,
      insertPending,
      lockDocument: jest.fn(),
    } as unknown as InvoiceReadingRepo,
    { consume } as unknown as AccountRateLimiter,
    { run: (task: (client: object) => unknown) => task({}) } as TransactionRunner,
  );
  return { service, readPurchaseDocument, mode, findLive, findOwned, findRetry, latestFailed, consume, insertPending };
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
    consume.mockResolvedValue({ allowed: false });
    await expect(service.create(actor, input)).rejects.toMatchObject({ code: 'RATE_LIMITED' });
    expect(insertPending).not.toHaveBeenCalled();
  });

  it('accepts a new submission after a permanent failure on the same document', async () => {
    const { service, latestFailed, consume, insertPending } = setup();
    latestFailed.mockResolvedValue({ id: 'old', status: 'FAILED', attempt: 1, errorCode: 'AI.INTERNAL_ERROR' });
    await expect(service.create(actor, input)).resolves.toEqual({ readingId: 'reading', status: 'PENDING' });
    expect(consume).toHaveBeenCalledTimes(1);
    expect(insertPending).toHaveBeenCalledWith(
      expect.objectContaining({ documentId: input.documentId, attempt: 1 }),
      expect.anything(),
    );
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
