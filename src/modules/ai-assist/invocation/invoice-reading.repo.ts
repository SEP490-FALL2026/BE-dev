import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Prisma, type PurchaseInvoiceReading } from '../../../generated/prisma/client';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AiProviderMode } from '../ai-service/ai-service.types';
import {
  claimNextSql,
  expirePendingSql,
  expireRunningSql,
  notBeforeSql,
  releaseToPendingSql,
} from './ai-job-queue.repo';
import { invoiceReadingFieldsJson, type CheckedAiPayload } from './invocation-content.json';

export interface NewInvoiceReading {
  organizationId: string;
  documentId: string;
  requestedByAppUserId: string;
  kind: 'REQUEST' | 'SUBSCRIPTION' | 'LICENSE_LOT';
  providerMode: AiProviderMode;
  attempt: 1 | 2;
  subscriptionId?: string;
  requestId?: string;
  licenseLotId?: string;
}
export type InvoiceReadingRecord = Omit<PurchaseInvoiceReading, 'fields'> & { fields: CheckedAiPayload | null };
const liveStatuses = ['PENDING', 'RUNNING', 'COMPLETED', 'NOT_READABLE'];
const columns = Prisma.sql`id, organization_id AS "organizationId", document_id AS "documentId", requested_by_app_user_id AS "requestedByAppUserId", kind, provider_mode AS "providerMode", invocation_id AS "invocationId", status, fields, attempt, not_before AS "notBefore", error_code AS "errorCode", created_at AS "createdAt", started_at AS "startedAt", finished_at AS "finishedAt"`;
const decode = (row: PurchaseInvoiceReading): InvoiceReadingRecord => ({
  ...row,
  fields: invoiceReadingFieldsJson.decode(row.fields),
});
const keyOf = (input: Pick<InvoiceReadingRecord, 'organizationId' | 'documentId' | 'providerMode'>) => ({
  organizationId: input.organizationId,
  documentId: input.documentId,
  providerMode: input.providerMode,
});

@Injectable()
export class InvoiceReadingRepo {
  constructor(private readonly prisma: PrismaService) {}

  async lockDocument(tx: DbTx, documentId: string): Promise<void> {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`invoice-reading:${documentId}`}, 0))`;
  }

  async findLive(input: NewInvoiceReading, tx?: DbTx): Promise<InvoiceReadingRecord | null> {
    const row = await (tx ?? this.prisma).purchaseInvoiceReading.findFirst({
      where: { ...keyOf(input), status: { in: liveStatuses } },
    });
    return row ? decode(row) : null;
  }

  async insertPending(input: NewInvoiceReading, tx?: DbTx): Promise<InvoiceReadingRecord | null> {
    const initial: Record<string, string> = {};
    if (input.kind === 'SUBSCRIPTION' && input.subscriptionId) initial.subscriptionId = input.subscriptionId;
    if (input.kind === 'REQUEST' && input.requestId) initial.requestId = input.requestId;
    if (input.kind === 'LICENSE_LOT' && input.licenseLotId) initial.licenseLotId = input.licenseLotId;
    const fields = Object.keys(initial).length > 0 ? JSON.stringify(initial) : null;
    await (tx ?? this.prisma)
      .$executeRaw`INSERT INTO purchase_invoice_readings (id, organization_id, document_id, requested_by_app_user_id, kind, provider_mode, attempt, not_before, status, fields)
      VALUES (${randomUUID()}::uuid, ${input.organizationId}::uuid, ${input.documentId}::uuid, ${input.requestedByAppUserId}::uuid, ${input.kind}, ${input.providerMode}::"AiProviderMode", ${input.attempt}::smallint, ${notBeforeSql(input.attempt)}, 'PENDING', ${fields}::jsonb)
      ON CONFLICT (organization_id, document_id, provider_mode) WHERE status IN ('PENDING','RUNNING','COMPLETED','NOT_READABLE') DO NOTHING`;
    return this.findLive(input, tx);
  }

  async findRetry(original: InvoiceReadingRecord): Promise<InvoiceReadingRecord | null> {
    const row = await this.prisma.purchaseInvoiceReading.findFirst({
      where: {
        ...keyOf(original),
        requestedByAppUserId: original.requestedByAppUserId,
        OR: [{ createdAt: { gt: original.createdAt } }, { createdAt: original.createdAt, id: { gt: original.id } }],
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    return row?.attempt === 2 ? decode(row) : null;
  }

  async retarget(
    tx: DbTx,
    id: string,
    kind: NewInvoiceReading['kind'],
    fields: CheckedAiPayload | null,
  ): Promise<InvoiceReadingRecord | null> {
    const changed = await tx.purchaseInvoiceReading.updateMany({
      where: { id, status: { in: ['PENDING', 'RUNNING', 'COMPLETED'] } },
      data: { kind, fields: invoiceReadingFieldsJson.encode(fields) },
    });
    if (changed.count !== 1) return null;
    return decode(await tx.purchaseInvoiceReading.findUniqueOrThrow({ where: { id } }));
  }

  /** Retires an empty COMPLETED reading so a fresh PENDING reading can be inserted under the active unique index (S8). */
  async retireEmpty(tx: DbTx, id: string): Promise<boolean> {
    const changed = await tx.purchaseInvoiceReading.updateMany({
      where: { id, status: 'COMPLETED' },
      data: { status: 'FAILED', errorCode: 'AI.OUTPUT_INVALID' },
    });
    return changed.count === 1;
  }

  async findRunning(id: string, tx: DbTx): Promise<InvoiceReadingRecord | null> {
    const row = await tx.purchaseInvoiceReading.findUnique({ where: { id, status: 'RUNNING' } });
    return row ? decode(row) : null;
  }

  async findOwned(id: string, requestedByAppUserId: string, tx?: DbTx): Promise<InvoiceReadingRecord | null> {
    const row = await (tx ?? this.prisma).purchaseInvoiceReading.findFirst({ where: { id, requestedByAppUserId } });
    return row ? decode(row) : null;
  }

  async completedByDocumentIds(
    documentIds: string[],
    tx?: DbTx,
    allowSimulation = false,
  ): Promise<InvoiceReadingRecord[]> {
    if (documentIds.length === 0) return [];
    const rows = await (tx ?? this.prisma).purchaseInvoiceReading.findMany({
      where: {
        documentId: { in: documentIds },
        status: 'COMPLETED',
        providerMode: allowSimulation ? { in: ['MODEL', 'SIMULATED'] } : 'MODEL',
      },
      orderBy: [{ documentId: 'asc' }, { createdAt: 'desc' }, { id: 'desc' }],
    });
    return rows.map(decode);
  }

  async failPendingModelReadings(): Promise<void> {
    await this.prisma.purchaseInvoiceReading.updateMany({
      where: { providerMode: 'MODEL', status: 'PENDING' },
      data: { status: 'FAILED', errorCode: 'AI.PROVIDER_UNAVAILABLE', finishedAt: new Date() },
    });
  }

  async claimNext(providerMode?: AiProviderMode): Promise<InvoiceReadingRecord | null> {
    const rows = await this.prisma.$queryRaw<PurchaseInvoiceReading[]>(
      claimNextSql('purchase_invoice_readings', columns, providerMode),
    );
    return rows[0] ? decode(rows[0]) : null;
  }

  async attachInvocation(tx: DbTx, id: string, invocationId: string): Promise<boolean> {
    return (
      (await tx.purchaseInvoiceReading.updateMany({ where: { id, status: 'RUNNING' }, data: { invocationId } }))
        .count === 1
    );
  }

  async finish(
    id: string,
    outcome: {
      status: 'COMPLETED' | 'NOT_READABLE' | 'FAILED';
      fields: CheckedAiPayload | null;
      errorCode: string | null;
    },
    tx?: DbTx,
  ): Promise<boolean> {
    const fields = outcome.fields === null ? null : JSON.stringify(invoiceReadingFieldsJson.encode(outcome.fields));
    const count = await (tx ?? this.prisma)
      .$executeRaw`UPDATE purchase_invoice_readings SET status=${outcome.status}, fields=${fields}::jsonb, error_code=${outcome.errorCode}, finished_at=now() WHERE id=${id}::uuid AND status='RUNNING'`;
    return count === 1;
  }

  async releaseToPending(
    id: string,
    tx?: DbTx,
    delaySeconds?: number,
    deferredForConfiguration = false,
  ): Promise<boolean> {
    return (
      (await (tx ?? this.prisma).$executeRaw(
        releaseToPendingSql('purchase_invoice_readings', id, delaySeconds, deferredForConfiguration),
      )) === 1
    );
  }

  async expireRunning(tx?: DbTx): Promise<InvoiceReadingRecord[]> {
    const rows = await (tx ?? this.prisma).$queryRaw<PurchaseInvoiceReading[]>(
      expireRunningSql('purchase_invoice_readings', columns),
    );
    return rows.map(decode);
  }

  async expirePending(tx?: DbTx): Promise<InvoiceReadingRecord[]> {
    const rows = await (tx ?? this.prisma).$queryRaw<PurchaseInvoiceReading[]>(
      expirePendingSql('purchase_invoice_readings', columns),
    );
    return rows.map(decode);
  }
}
