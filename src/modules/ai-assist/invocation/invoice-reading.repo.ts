import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Prisma, type PurchaseInvoiceReading } from '../../../generated/prisma/client';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AiProviderMode } from '../ai-service/ai-service.types';
import { invoiceReadingFieldsJson, type CheckedAiPayload } from './invocation-content.json';

export interface NewInvoiceReading {
  organizationId: string;
  documentId: string;
  requestedByAppUserId: string;
  kind: 'REQUEST' | 'SUBSCRIPTION' | 'LICENSE_LOT';
  providerMode: AiProviderMode;
  attempt: 1 | 2;
  subscriptionId?: string;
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
    const fields = input.subscriptionId ? JSON.stringify({ subscriptionId: input.subscriptionId }) : null;
    await (tx ?? this.prisma)
      .$executeRaw`INSERT INTO purchase_invoice_readings (id, organization_id, document_id, requested_by_app_user_id, kind, provider_mode, attempt, not_before, status, fields)
      VALUES (${randomUUID()}::uuid, ${input.organizationId}::uuid, ${input.documentId}::uuid, ${input.requestedByAppUserId}::uuid, ${input.kind}, ${input.providerMode}::"AiProviderMode", ${input.attempt}::smallint, now() + CASE WHEN ${input.attempt}::int=2 THEN interval '30 seconds' ELSE interval '0 seconds' END, 'PENDING', ${fields}::jsonb)
      ON CONFLICT (organization_id, document_id, provider_mode) WHERE status IN ('PENDING','RUNNING','COMPLETED','NOT_READABLE') DO NOTHING`;
    return this.findLive(input, tx);
  }

  async latestFailed(input: NewInvoiceReading, tx?: DbTx): Promise<InvoiceReadingRecord | null> {
    const row = await (tx ?? this.prisma).purchaseInvoiceReading.findFirst({
      where: { ...keyOf(input), status: 'FAILED' },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
    return row ? decode(row) : null;
  }

  async findRetry(original: InvoiceReadingRecord): Promise<InvoiceReadingRecord | null> {
    const row = await this.prisma.purchaseInvoiceReading.findFirst({
      where: {
        ...keyOf(original),
        requestedByAppUserId: original.requestedByAppUserId,
        createdAt: { gte: original.createdAt },
        attempt: 2,
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    return row ? decode(row) : null;
  }

  async findOwned(id: string, requestedByAppUserId: string, tx?: DbTx): Promise<InvoiceReadingRecord | null> {
    const row = await (tx ?? this.prisma).purchaseInvoiceReading.findFirst({ where: { id, requestedByAppUserId } });
    return row ? decode(row) : null;
  }

  async completedByDocumentIds(documentIds: string[], tx?: DbTx): Promise<InvoiceReadingRecord[]> {
    if (documentIds.length === 0) return [];
    const rows = await (tx ?? this.prisma).purchaseInvoiceReading.findMany({
      where: { documentId: { in: documentIds }, status: 'COMPLETED', providerMode: 'MODEL' },
      orderBy: [{ documentId: 'asc' }, { createdAt: 'desc' }, { id: 'desc' }],
    });
    return rows.map(decode);
  }

  async claimNext(): Promise<InvoiceReadingRecord | null> {
    const rows = await this.prisma.$queryRaw<
      PurchaseInvoiceReading[]
    >(Prisma.sql`UPDATE purchase_invoice_readings SET status='RUNNING', started_at=now()
      WHERE id=(SELECT id FROM purchase_invoice_readings WHERE status='PENDING' AND not_before<=now() ORDER BY created_at,id LIMIT 1 FOR UPDATE SKIP LOCKED)
      AND status='PENDING' RETURNING ${columns}`);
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

  async releaseToPending(id: string, tx?: DbTx): Promise<boolean> {
    return (
      (
        await (tx ?? this.prisma).purchaseInvoiceReading.updateMany({
          where: { id, status: 'RUNNING' },
          data: { status: 'PENDING', invocationId: null, startedAt: null, finishedAt: null, errorCode: null },
        })
      ).count === 1
    );
  }

  async expireRunning(tx?: DbTx): Promise<InvoiceReadingRecord[]> {
    const rows = await (tx ?? this.prisma).$queryRaw<
      PurchaseInvoiceReading[]
    >(Prisma.sql`UPDATE purchase_invoice_readings SET status='FAILED', error_code='AI.PROVIDER_TIMEOUT', finished_at=now()
      WHERE status='RUNNING' AND started_at<now()-interval '150 seconds' RETURNING ${columns}`);
    return rows.map(decode);
  }

  async expirePending(tx?: DbTx): Promise<InvoiceReadingRecord[]> {
    const rows = await (tx ?? this.prisma).$queryRaw<
      PurchaseInvoiceReading[]
    >(Prisma.sql`UPDATE purchase_invoice_readings SET status='FAILED', error_code='AI.QUEUE_EXPIRED', finished_at=now()
      WHERE status='PENDING' AND created_at<now()-interval '15 minutes'
      AND NOT EXISTS (SELECT 1 FROM request_analyses WHERE started_at>now()-interval '150 seconds')
      AND NOT EXISTS (SELECT 1 FROM purchase_invoice_readings WHERE started_at>now()-interval '150 seconds') RETURNING ${columns}`);
    return rows.map(decode);
  }
}
