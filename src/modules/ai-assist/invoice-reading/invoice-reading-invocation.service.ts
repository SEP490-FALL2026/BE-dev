import { Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { TransactionRunner, type DbTx } from '../../../infrastructure/database/transaction-runner';
import { AuditApi } from '../../audit/public/audit.api';
import { aiInvocationEvent } from '../invocation/invocation-audit-event.mapper';
import { AI_JOB_TIMING, CONFIGURATION_DEFERRAL } from '../invocation/ai-job-queue.types';
import { AiInvocationHistoryStore } from '../invocation/invocation-history-store.types';
import { AiInvocationRepo } from '../invocation/invocation.repo';
import {
  InvoiceReadingRepo,
  type InvoiceReadingRecord,
  type NewInvoiceReading,
} from '../invocation/invoice-reading.repo';
import { InvoiceReadingClaimLost } from './invoice-reading.errors';
import { targetFieldsOf, targetOf } from './invoice-reading.types';
import {
  INVOICE_READING_FEATURE,
  isTransientInvoiceReadingError,
  type InvoiceCallResult,
  type InvoiceCallSource,
} from './invoice-reading.types';

type AddSuggestions = (
  row: InvoiceReadingRecord,
  fields: NonNullable<InvoiceCallResult['fields']>,
  tx: DbTx,
) => Promise<void>;

@Injectable()
export class InvoiceReadingInvocationService {
  constructor(
    private readonly transactions: TransactionRunner,
    private readonly invocations: AiInvocationRepo,
    private readonly history: AiInvocationHistoryStore,
    private readonly audit: AuditApi,
    private readonly readings: InvoiceReadingRepo,
  ) {}

  admit(row: InvoiceReadingRecord, source: InvoiceCallSource): Promise<string | null> {
    const at = new Date();
    const bytes = Buffer.from(source.document.contentBase64, 'base64');
    const context = {
      documentId: row.documentId,
      sha256: createHash('sha256').update(bytes).digest('hex'),
      sizeBytes: bytes.length,
    };
    return this.transactions
      .run(async (tx) => {
        const { id } = await this.invocations.insertRunning(tx, {
          organizationId: row.organizationId,
          feature: INVOICE_READING_FEATURE,
          actorAppUserId: source.actor.appUserId,
          actorEmployeeId: source.actor.employeeId,
          providerMode: row.providerMode,
          sourceRevision: ['DOCUMENT', row.documentId, row.attempt].join(':'),
          at,
          startedAt: at,
        });
        if (!(await this.readings.attachInvocation(tx, row.id, id))) throw new InvoiceReadingClaimLost();
        await this.history.recordAdmitted(tx, {
          invocationId: id,
          organizationId: row.organizationId,
          at,
          context,
        });
        await this.audit.record(
          tx,
          aiInvocationEvent('REQUESTED', source.actor, row.organizationId, id, INVOICE_READING_FEATURE, {
            providerMode: row.providerMode,
          }),
        );
        return id;
      })
      .catch((error: unknown) => {
        if (error instanceof InvoiceReadingClaimLost) return null;
        throw error;
      });
  }

  finish(
    row: InvoiceReadingRecord,
    source: InvoiceCallSource,
    invocationId: string,
    result: InvoiceCallResult,
    stopped: boolean,
    addSuggestions: AddSuggestions,
  ) {
    const at = new Date();
    return this.transactions.run(async (tx) => {
      const { outcome, state, deferSeconds } = result;
      await this.readings.lockDocument(tx, row.documentId);
      const latest = await this.readings.findRunning(row.id, tx);
      if (!latest) return;
      const keepPending = stopped || deferSeconds !== undefined;
      const updated = keepPending
        ? await this.readings.releaseToPending(
            row.id,
            tx,
            deferSeconds,
            deferSeconds !== undefined && outcome.errorCode === CONFIGURATION_DEFERRAL,
          )
        : await this.completeReading(tx, latest, result, addSuggestions);
      if (!updated) return;
      await this.invocations.finish(tx, invocationId, outcome, at);
      await this.audit.record(
        tx,
        aiInvocationEvent(
          state === 'FAILED' ? 'FAILED' : 'COMPLETED',
          source.actor,
          row.organizationId,
          invocationId,
          INVOICE_READING_FEATURE,
          { providerMode: row.providerMode, status: outcome.status, errorCode: outcome.errorCode },
        ),
      );
      if (!keepPending && outcome.errorCode) await this.retry(latest, outcome.errorCode, tx);
    });
  }

  private async completeReading(
    tx: DbTx,
    latest: InvoiceReadingRecord,
    result: InvoiceCallResult,
    addSuggestions: AddSuggestions,
  ) {
    const { fields, state, outcome, textSource } = result;
    if (fields) await addSuggestions(latest, fields, tx);
    const targetFields = targetFieldsOf(targetOf(latest));
    const stored = fields
      ? {
          ...fields,
          ...targetFields,
          ...(textSource ? { textSource } : {}),
        }
      : null;
    return this.readings.finish(latest.id, { status: state, fields: stored, errorCode: outcome.errorCode }, tx);
  }

  async failBeforeCalling(row: InvoiceReadingRecord, code: string) {
    await this.readings.finish(row.id, { status: 'FAILED', fields: null, errorCode: code });
  }

  expire(at: Date) {
    return this.transactions.run(async (tx) => {
      const expired = await this.readings.expireRunning(tx);
      for (const row of expired) {
        if (row.invocationId) {
          await this.invocations.expire(
            tx,
            row.invocationId,
            new Date(at.getTime() - AI_JOB_TIMING.runningStuckSeconds * 1000),
            at,
          );
        }
      }
      for (const row of [...expired, ...(await this.readings.expirePending(tx))]) {
        if (row.errorCode) await this.retry(row, row.errorCode, tx);
      }
    });
  }

  private async retry(row: InvoiceReadingRecord, code: string, tx: DbTx) {
    if (row.attempt === 1 && isTransientInvoiceReadingError(code)) {
      const target = targetOf(row);
      await this.readings.insertPending(
        {
          ...row,
          kind: row.kind as NewInvoiceReading['kind'],
          attempt: 2,
          ...(target.kind === 'SUBSCRIPTION' ? { subscriptionId: target.subscriptionId } : {}),
          ...(target.kind === 'REQUEST' ? { requestId: target.requestId } : {}),
          ...(target.kind === 'LICENSE_LOT' ? { licenseLotId: target.licenseLotId } : {}),
        },
        tx,
      );
    }
  }
}
