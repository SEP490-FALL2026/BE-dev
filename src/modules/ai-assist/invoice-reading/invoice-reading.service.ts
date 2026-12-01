import { Injectable } from '@nestjs/common';
import { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import { AccountRateLimiter } from '../../../infrastructure/security/account-rate-limit';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { CatalogApi } from '../../catalog/public/catalog.api';
import { AiServiceClients } from '../ai-service/ai-service-clients.service';
import { INVOICE_MAX_BYTES } from '../ai-service/ai-contract-v2.types';
import { CONFIGURATION_DEFERRAL, CONFIGURATION_DEFERRAL_EXPIRED } from '../invocation/ai-job-queue.types';
import { AiDisabledError, AiProviderUnavailableError } from '../invocation/invocation.errors';
import {
  InvoiceReadingRepo,
  type InvoiceReadingRecord,
  type NewInvoiceReading,
} from '../invocation/invoice-reading.repo';
import { InvoiceReadingRunService } from './invoice-reading-run.service';
import { InvoiceReadingError } from './invoice-reading.errors';
import { invoiceFieldsSchema } from './invoice-span.policy';
import {
  INVOICE_READING_HOURLY_LIMIT,
  INVOICE_READING_RATE_WINDOW_MS,
  isTransientInvoiceReadingError,
} from './invoice-reading.types';

@Injectable()
export class InvoiceReadingService {
  constructor(
    private readonly catalog: CatalogApi,
    private readonly queue: InvoiceReadingRunService,
    private readonly clients: AiServiceClients,
    private readonly readings: InvoiceReadingRepo,
    private readonly rateLimiter: AccountRateLimiter,
    private readonly transactions: TransactionRunner,
  ) {}

  async create(
    actor: AuthenticatedPrincipal,
    body: { documentId: string; kind: NewInvoiceReading['kind']; subscriptionId?: string },
  ) {
    const document = await this.catalog.readPurchaseDocument(actor.appUserId, body.documentId);
    if (!document) throw new InvoiceReadingError('DOCUMENT_NOT_FOUND');
    if (document.sizeBytes > INVOICE_MAX_BYTES) throw new InvoiceReadingError('FILE_TOO_LARGE');

    const providerMode = await this.queue.mode();
    if (!providerMode) throw new AiDisabledError();
    if (!this.clients.forMode(providerMode).configured()) throw new AiProviderUnavailableError();
    const input: NewInvoiceReading = {
      ...body,
      organizationId: document.organizationId,
      requestedByAppUserId: actor.appUserId,
      providerMode,
      attempt: 1,
    };
    const row = await this.enqueue(input);
    return { readingId: row.id, status: row.status };
  }

  private enqueue(input: NewInvoiceReading) {
    return this.transactions.run(async (tx) => {
      await this.readings.lockDocument(tx, input.documentId);
      const existing = await this.readings.findLive(input, tx);
      if (existing) return existing;
      const failed = await this.readings.latestFailed(input, tx);
      if (failed && isTransientInvoiceReadingError(failed.errorCode)) return failed;
      const quota = await this.rateLimiter.consume({
        bucket: 'ai-invoice-reading',
        appUserId: input.requestedByAppUserId,
        limit: INVOICE_READING_HOURLY_LIMIT,
        windowMs: INVOICE_READING_RATE_WINDOW_MS,
      });
      if (!quota.allowed) throw new InvoiceReadingError('RATE_LIMITED');
      const row = await this.readings.insertPending(input, tx);
      if (!row) throw new Error('The purchase invoice reading was not persisted.');
      return row;
    });
  }

  async get(actor: AuthenticatedPrincipal, id: string) {
    const original = await this.readings.findOwned(id, actor.appUserId);
    if (!original) throw new InvoiceReadingError('NOT_FOUND');
    const row = await this.currentReading(original);
    const checked = invoiceFieldsSchema.safeParse(row.fields);
    return {
      reading: {
        id: original.id,
        documentId: row.documentId,
        status: row.status,
        simulated: row.providerMode === 'SIMULATED',
        errorCode:
          row.status === 'PENDING' || row.status === 'RUNNING'
            ? null
            : row.errorCode === CONFIGURATION_DEFERRAL_EXPIRED
              ? CONFIGURATION_DEFERRAL
              : row.errorCode,
        result: checked.success ? checked.data : null,
      },
    };
  }

  private async currentReading(original: InvoiceReadingRecord) {
    if (original.status !== 'FAILED' || original.attempt !== 1 || !isTransientInvoiceReadingError(original.errorCode))
      return original;
    return (await this.readings.findRetry(original)) ?? original;
  }
}
