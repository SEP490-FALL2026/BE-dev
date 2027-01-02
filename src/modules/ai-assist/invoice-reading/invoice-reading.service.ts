import { Injectable, Optional } from '@nestjs/common';
import { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import { AccountRateLimiter } from '../../../infrastructure/security/account-rate-limit';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { CatalogApi } from '../../catalog/public/catalog.api';
import { AiServiceClients } from '../ai-service/ai-service-clients.service';
import { INVOICE_MAX_BYTES } from '../ai-service/ai-contract-v2.types';
import { AiDisabledError, AiProviderUnavailableError } from '../invocation/invocation.errors';
import { CONFIGURATION_DEFERRAL, CONFIGURATION_DEFERRAL_EXPIRED } from '../invocation/ai-job-queue.types';
import {
  InvoiceReadingRepo,
  type InvoiceReadingRecord,
  type NewInvoiceReading,
} from '../invocation/invoice-reading.repo';
import { InvoiceReadingRunService } from './invoice-reading-run.service';
import { InvoiceReadingError } from './invoice-reading.errors';
import { InvoicePrefillService } from './prefill/invoice-prefill.service';
import {
  fieldsOf,
  INVOICE_READING_HOURLY_LIMIT,
  INVOICE_READING_RATE_WINDOW_MS,
  isEmptyReading,
  isTransientInvoiceReadingError,
  repairsOf,
  sameTarget,
  signConflictOf,
  creditPaperOf,
  targetFieldsOf,
  targetOf,
  textSourceOf,
  type InvoiceReadingTarget,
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
    @Optional() private readonly prefill?: InvoicePrefillService,
  ) {}

  async create(
    actor: AuthenticatedPrincipal,
    body: {
      documentId: string;
      kind: NewInvoiceReading['kind'];
      subscriptionId?: string;
      requestId?: string;
      licenseLotId?: string;
    },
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

  private async enqueue(input: NewInvoiceReading) {
    const existing = await this.transactions.run(async (tx) => {
      await this.readings.lockDocument(tx, input.documentId);
      return this.reuse(input, tx, await this.readings.findLive(input, tx));
    });
    if (existing) return existing;
    const quota = await this.rateLimiter.consume({
      bucket: 'ai-invoice-reading',
      appUserId: input.requestedByAppUserId,
      limit: INVOICE_READING_HOURLY_LIMIT,
      windowMs: INVOICE_READING_RATE_WINDOW_MS,
    });
    if (!quota.allowed) {
      throw new InvoiceReadingError('RATE_LIMITED', Math.max(1, Math.ceil(quota.retryAfterMs / 1000)));
    }
    return this.transactions.run(async (tx) => {
      await this.readings.lockDocument(tx, input.documentId);
      const live = await this.readings.findLive(input, tx);
      const concurrent = await this.reuse(input, tx, live);
      if (concurrent) return concurrent;
      if (live && isEmptyReading(live)) {
        const retired = await this.readings.retireEmpty(tx, live.id);
        if (!retired) throw new Error('The purchase invoice reading was not persisted.');
      }
      const row = await this.readings.insertPending(input, tx);
      if (!row) throw new Error('The purchase invoice reading was not persisted.');
      return row;
    });
  }

  private targetFromInput(input: NewInvoiceReading): InvoiceReadingTarget {
    if (input.kind === 'SUBSCRIPTION') return { kind: 'SUBSCRIPTION', subscriptionId: input.subscriptionId };
    if (input.kind === 'LICENSE_LOT') return { kind: 'LICENSE_LOT', licenseLotId: input.licenseLotId };
    return { kind: 'REQUEST', requestId: input.requestId };
  }

  private async reuse(
    input: NewInvoiceReading,
    tx: Parameters<InvoiceReadingRepo['lockDocument']>[0],
    row: InvoiceReadingRecord | null,
  ) {
    if (!row || isEmptyReading(row)) return null;
    const nextTarget = this.targetFromInput(input);
    if (row.status === 'NOT_READABLE' || sameTarget(targetOf(row), nextTarget)) return row;
    const targetFields = targetFieldsOf(nextTarget);
    const target = Object.keys(targetFields).length > 0 ? targetFields : null;
    if (row.status !== 'COMPLETED') return this.readings.retarget(tx, row.id, input.kind, target);
    return this.retargetCompleted(row, input.kind, nextTarget, targetFields, tx);
  }

  private async retargetCompleted(
    row: InvoiceReadingRecord,
    kind: NewInvoiceReading['kind'],
    nextTarget: InvoiceReadingTarget,
    targetFields: Record<string, string>,
    tx: Parameters<InvoiceReadingRepo['lockDocument']>[0],
  ) {
    const fields = fieldsOf(row);
    if (!fields) return row;
    const subscriptionId = nextTarget.kind === 'SUBSCRIPTION' ? nextTarget.subscriptionId : undefined;
    await this.queue.addSubscriptionSuggestions(row.organizationId, subscriptionId, fields, tx);
    const textSource = textSourceOf(row);
    const signConflict = signConflictOf(row);
    const creditPaper = creditPaperOf(row);
    const repairs = repairsOf(row);
    return this.readings.retarget(tx, row.id, kind, {
      ...fields,
      ...(textSource ? { textSource } : {}),
      ...(signConflict ? { signConflict: true } : {}),
      ...(creditPaper ? { creditPaper: true } : {}),
      ...(repairs ? { repairs } : {}),
      ...targetFields,
    });
  }

  async get(actor: AuthenticatedPrincipal, id: string) {
    const original = await this.readings.findOwned(id, actor.appUserId);
    if (!original) throw new InvoiceReadingError('NOT_FOUND');
    const row = await this.currentReading(original);
    const result = fieldsOf(row);
    const textSource = textSourceOf(row) ?? (result && row.errorCode === null ? 'PDF_TEXT' : null);
    const prefill =
      row.status === 'COMPLETED' && result !== null && this.prefill
        ? await this.prefill.compute(
            row.organizationId,
            result,
            textSource,
            targetOf(row),
            signConflictOf(row),
            creditPaperOf(row),
          )
        : null;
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
        textSource,
        result,
        prefill,
      },
    };
  }

  private async currentReading(original: InvoiceReadingRecord) {
    if (original.status !== 'FAILED' || original.attempt !== 1 || !isTransientInvoiceReadingError(original.errorCode))
      return original;
    return (await this.readings.findRetry(original)) ?? original;
  }
}
