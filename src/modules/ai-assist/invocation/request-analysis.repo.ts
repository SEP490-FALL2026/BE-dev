import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Prisma, type RequestAnalysis } from '../../../generated/prisma/client';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AiProviderMode } from '../ai-service/ai-service.types';
import { requestAnalysisReadingsJson, type CheckedAiPayload } from './invocation-content.json';

export interface NewRequestAnalysis {
  organizationId: string;
  subjectKind: 'REQUEST' | 'TICKET' | 'GROUP';
  subjectId: string;
  stepId: string;
  stepKind: 'NEED' | 'SPEND';
  fingerprint: string;
  providerMode: AiProviderMode;
  attempt: 1 | 2;
}
export type RequestAnalysisRecord = Omit<RequestAnalysis, 'readings'> & { readings: CheckedAiPayload | null };
export const sourceRevisionOf = (kind: string, id: string, fingerprint: string, analysisId: string): string =>
  `${kind}:${id}:${fingerprint}:${analysisId}`;
const liveStatuses = ['PENDING', 'RUNNING', 'DONE'];
const columns = Prisma.sql`id, organization_id AS "organizationId", subject_kind AS "subjectKind", subject_id AS "subjectId", step_id AS "stepId", step_kind AS "stepKind", fingerprint, provider_mode AS "providerMode", attempt, not_before AS "notBefore", invocation_id AS "invocationId", status, error_code AS "errorCode", readings, created_at AS "createdAt", started_at AS "startedAt", finished_at AS "finishedAt"`;
const decode = (row: RequestAnalysis): RequestAnalysisRecord => ({
  ...row,
  readings: requestAnalysisReadingsJson.decode(row.readings),
});
const keyOf = (input: NewRequestAnalysis) => ({
  organizationId: input.organizationId,
  subjectKind: input.subjectKind,
  subjectId: input.subjectId,
  fingerprint: input.fingerprint,
  providerMode: input.providerMode,
});

@Injectable()
export class RequestAnalysisRepo {
  constructor(private readonly prisma: PrismaService) {}

  async findLive(input: NewRequestAnalysis, tx?: DbTx): Promise<RequestAnalysisRecord | null> {
    const row = await (tx ?? this.prisma).requestAnalysis.findFirst({
      where: { ...keyOf(input), status: { in: liveStatuses } },
    });
    return row ? decode(row) : null;
  }

  async findLiveFor(inputs: readonly NewRequestAnalysis[], tx?: DbTx): Promise<RequestAnalysisRecord[]> {
    if (inputs.length === 0) return [];
    const rows = await (tx ?? this.prisma).requestAnalysis.findMany({
      where: { OR: inputs.map((input) => ({ ...keyOf(input), stepId: input.stepId })), status: { in: liveStatuses } },
    });
    return rows.map(decode);
  }

  async insertPending(input: NewRequestAnalysis, tx?: DbTx): Promise<RequestAnalysisRecord | null> {
    const db = tx ?? this.prisma;
    await db.$executeRaw`INSERT INTO request_analyses (id, organization_id, subject_kind, subject_id, step_id, step_kind, fingerprint, provider_mode, attempt, not_before, status)
      VALUES (${randomUUID()}::uuid, ${input.organizationId}::uuid, ${input.subjectKind}, ${input.subjectId}::uuid, ${input.stepId}::uuid, ${input.stepKind}, ${input.fingerprint}, ${input.providerMode}::"AiProviderMode", ${input.attempt}::smallint, now() + CASE WHEN ${input.attempt}::int=2 THEN interval '30 seconds' ELSE interval '0 seconds' END, 'PENDING')
      ON CONFLICT (organization_id, subject_kind, subject_id, fingerprint, provider_mode) WHERE status IN ('PENDING','RUNNING','DONE') DO NOTHING`;
    return this.findLive(input, tx);
  }

  async hasAnyForSubjects(
    subjects: { kind: NewRequestAnalysis['subjectKind']; id: string }[],
    tx?: DbTx,
  ): Promise<Set<string>> {
    if (subjects.length === 0) return new Set();
    const pairs = Prisma.join(subjects.map((subject) => Prisma.sql`(${subject.kind}, ${subject.id}::uuid)`));
    const rows = await (tx ?? this.prisma).$queryRaw<{ subjectKind: string; subjectId: string }[]>(Prisma.sql`
      SELECT DISTINCT subject_kind AS "subjectKind", subject_id AS "subjectId" FROM request_analyses
      WHERE (subject_kind,subject_id) IN (${pairs})`);
    return new Set(rows.map((row) => `${row.subjectKind}:${row.subjectId}`));
  }

  async latestFailed(input: NewRequestAnalysis, tx?: DbTx): Promise<RequestAnalysisRecord | null> {
    const row = await (tx ?? this.prisma).requestAnalysis.findFirst({
      where: { ...keyOf(input), status: 'FAILED' },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
    return row ? decode(row) : null;
  }

  async claimNext(): Promise<RequestAnalysisRecord | null> {
    const rows = await this.prisma.$queryRaw<
      RequestAnalysis[]
    >(Prisma.sql`UPDATE request_analyses SET status='RUNNING', started_at=now()
      WHERE id=(SELECT id FROM request_analyses WHERE status='PENDING' AND not_before<=now() ORDER BY created_at,id LIMIT 1 FOR UPDATE SKIP LOCKED)
      AND status='PENDING' RETURNING ${columns}`);
    return rows[0] ? decode(rows[0]) : null;
  }

  async retireStale(id: string): Promise<boolean> {
    return (
      (
        await this.prisma.requestAnalysis.updateMany({
          where: { id, status: 'DONE' },
          data: { status: 'FAILED', errorCode: 'AI.SOURCE_STALE', readings: Prisma.DbNull },
        })
      ).count === 1
    );
  }

  async attachInvocation(tx: DbTx, id: string, invocationId: string): Promise<boolean> {
    return (
      (await tx.requestAnalysis.updateMany({ where: { id, status: 'RUNNING' }, data: { invocationId } })).count === 1
    );
  }

  async finish(
    id: string,
    outcome: { status: 'DONE' | 'FAILED'; readings: CheckedAiPayload | null; errorCode: string | null },
    tx?: DbTx,
  ): Promise<boolean> {
    const readings =
      outcome.readings === null ? null : JSON.stringify(requestAnalysisReadingsJson.encode(outcome.readings));
    const count = await (tx ?? this.prisma)
      .$executeRaw`UPDATE request_analyses SET status=${outcome.status}, readings=${readings}::jsonb, error_code=${outcome.errorCode}, finished_at=now() WHERE id=${id}::uuid AND status='RUNNING'`;
    return count === 1;
  }

  async releaseToPending(id: string, tx?: DbTx): Promise<boolean> {
    return (
      (
        await (tx ?? this.prisma).requestAnalysis.updateMany({
          where: { id, status: 'RUNNING' },
          data: { status: 'PENDING', invocationId: null, startedAt: null, finishedAt: null, errorCode: null },
        })
      ).count === 1
    );
  }

  async expireRunning(tx?: DbTx): Promise<RequestAnalysisRecord[]> {
    const rows = await (tx ?? this.prisma).$queryRaw<
      RequestAnalysis[]
    >(Prisma.sql`UPDATE request_analyses SET status='FAILED', error_code='AI.PROVIDER_TIMEOUT', finished_at=now()
      WHERE status='RUNNING' AND started_at<now()-interval '150 seconds' RETURNING ${columns}`);
    return rows.map(decode);
  }

  async expirePending(tx?: DbTx): Promise<RequestAnalysisRecord[]> {
    const rows = await (tx ?? this.prisma).$queryRaw<
      RequestAnalysis[]
    >(Prisma.sql`UPDATE request_analyses SET status='FAILED', error_code='AI.QUEUE_EXPIRED', finished_at=now()
      WHERE status='PENDING' AND created_at<now()-interval '15 minutes'
      AND NOT EXISTS (SELECT 1 FROM request_analyses WHERE started_at>now()-interval '150 seconds')
      AND NOT EXISTS (SELECT 1 FROM purchase_invoice_readings WHERE started_at>now()-interval '150 seconds') RETURNING ${columns}`);
    return rows.map(decode);
  }
}
