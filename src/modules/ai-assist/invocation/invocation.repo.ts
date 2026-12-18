import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { aiInvocationResultJson } from './invocation-content.json';
import { JsonColumnShapeError } from '../../../infrastructure/database/json-column.errors';
import type {
  InvocationKey,
  InvocationMetadata,
  InvocationOutcome,
  InvocationOwner,
  InvocationRecord,
  LiveInvocation,
  NewInvocation,
  StuckInvocation,
} from './invocation.types';

/** The statuses that hold the place of a queue revision: the partial unique index of the migration. */
const KEPT_STATUSES = ['PENDING', 'RUNNING', 'COMPLETED'] as const;
const LIVE_STATUSES = ['PENDING', 'RUNNING'] as const;
const isKept = (status: string): status is LiveInvocation['status'] =>
  (KEPT_STATUSES as readonly string[]).includes(status);
/** The code of a run taken for stuck. */
const STUCK_CODE = 'AI.PROVIDER_TIMEOUT';

const NO_METADATA = {
  modelId: null,
  modelRevision: null,
  promptVersion: null,
  schemaVersion: null,
  configHash: null,
  latencyMs: null,
  promptTokens: null,
  completionTokens: null,
};

/** The columns of what the AI service said about itself; all NULL for a call it never answered. */
function metadataColumns(metadata: InvocationMetadata | null) {
  if (metadata === null) return NO_METADATA;
  const { configFingerprint, ...columns } = metadata;

  return { ...columns, configHash: configFingerprint };
}

/** The calls of one person and feature, in every mode, whatever else the key object carries. */
const ownedBy = (owner: InvocationOwner) => ({
  organizationId: owner.organizationId,
  actorAppUserId: owner.actorAppUserId,
  feature: owner.feature,
});

/**
 * The calls of one person and feature made in one mode: the columns of the partial unique index but the revision. The mode is
 * written out, not left to the spread of the key, so the call kept in the other mode is never given back.
 */
const whose = (key: InvocationKey) => ({ ...ownedBy(key), providerMode: key.providerMode });

/** A live call that started (or, never started, was made) before `startedBefore`. */
const stuckSince = (startedBefore: Date) => ({
  status: { in: [...LIVE_STATUSES] },
  OR: [{ startedAt: { lt: startedBefore } }, { startedAt: null, createdAt: { lt: startedBefore } }],
});

/**
 * The calls of the AI (`ai_invocations`); what was said in them is the history store's (`AiInvocationHistoryStore`). Every change of status is conditional
 * on the status it leaves, so a run that finishes late never overwrites a call that was taken for stuck, and the other way round.
 */
@Injectable()
export class AiInvocationRepo {
  constructor(private readonly prisma: PrismaService) {}

  /** A new call. Its content row is written by the history store in the same transaction. A second call kept for the same revision is refused by the unique index (P2002). */
  async insert(tx: DbTx, input: NewInvocation): Promise<{ id: string }> {
    const row = await tx.aiInvocation.create({
      data: {
        organizationId: input.organizationId,
        feature: input.feature,
        actorAppUserId: input.actorAppUserId,
        actorEmployeeId: input.actorEmployeeId,
        status: input.status,
        providerMode: input.providerMode,
        sourceRevision: input.sourceRevision,
        errorCode: input.errorCode,
        createdAt: input.at,
        finishedAt: input.status === 'FAILED' ? input.at : null,
      },
      select: { id: true },
    });

    return { id: row.id };
  }

  async insertRunning(
    tx: DbTx,
    input: Omit<NewInvocation, 'status' | 'errorCode'> & { startedAt: Date },
  ): Promise<{ id: string }> {
    return tx.aiInvocation.create({
      data: {
        organizationId: input.organizationId,
        feature: input.feature,
        actorAppUserId: input.actorAppUserId,
        actorEmployeeId: input.actorEmployeeId,
        status: 'RUNNING',
        providerMode: input.providerMode,
        sourceRevision: input.sourceRevision,
        createdAt: input.at,
        startedAt: input.startedAt,
        errorCode: null,
      },
      select: { id: true },
    });
  }

  /** The call kept for this queue revision of the person in the mode of the key, if any. */
  async findLive(key: InvocationKey & { sourceRevision: string }, tx?: DbTx): Promise<LiveInvocation | null> {
    const row = await (tx ?? this.prisma).aiInvocation.findFirst({
      where: { ...whose(key), sourceRevision: key.sourceRevision, status: { in: [...KEPT_STATUSES] } },
      select: { id: true, status: true },
    });

    return row && isKept(row.status) ? { id: row.id, status: row.status } : null;
  }

  /**
   * The live calls of the person that started before `startedBefore`, in every mode (a run stuck is stuck whatever its source), each
   * with the mode it was made in.
   */
  async stuckOf(tx: DbTx, owner: InvocationOwner, startedBefore: Date): Promise<StuckInvocation[]> {
    return tx.aiInvocation.findMany({
      where: { ...ownedBy(owner), ...stuckSince(startedBefore) },
      select: { id: true, providerMode: true },
      orderBy: { id: 'asc' },
    });
  }

  /** Takes the call for stuck: FAILED with `AI.PROVIDER_TIMEOUT`, when it is still live and started before `startedBefore`. */
  async expire(tx: DbTx, id: string, startedBefore: Date, at: Date): Promise<boolean> {
    const { count } = await tx.aiInvocation.updateMany({
      where: { id, ...stuckSince(startedBefore) },
      data: { status: 'FAILED', errorCode: STUCK_CODE, finishedAt: at },
    });

    return count === 1;
  }

  /** Expires all stuck RUNNING ceiling-document invocations across all callers. */
  async expireStuckCeiling(tx: DbTx, startedBefore: Date, at: Date): Promise<number> {
    const { count } = await tx.aiInvocation.updateMany({
      where: { feature: 'CEILING_DOCUMENT_READING', status: 'RUNNING', startedAt: { lt: startedBefore } },
      data: { status: 'FAILED', errorCode: STUCK_CODE, finishedAt: at },
    });

    return count;
  }

  /** True when the invocation is still RUNNING (has not been expired by sweep). */
  async isRunning(id: string): Promise<boolean> {
    const row = await this.prisma.aiInvocation.findFirst({
      where: { id, status: 'RUNNING' },
      select: { id: true },
    });
    return row !== null;
  }

  /** PENDING → RUNNING; false when the call is no longer pending. */
  async markRunning(id: string, at: Date): Promise<boolean> {
    const { count } = await this.prisma.aiInvocation.updateMany({
      where: { id, status: 'PENDING' },
      data: { status: 'RUNNING', startedAt: at },
    });

    return count === 1;
  }

  /** RUNNING → the outcome's status, code and metadata; false (and nothing written) when the call is no longer running. The content is the history store's. */
  async finish(tx: DbTx, id: string, outcome: InvocationOutcome, at: Date): Promise<boolean> {
    const { count } = await tx.aiInvocation.updateMany({
      where: { id, status: 'RUNNING' },
      data: {
        status: outcome.status,
        errorCode: outcome.errorCode,
        finishedAt: at,
        ...metadataColumns(outcome.metadata),
      },
    });

    return count === 1;
  }

  /**
   * The call if this account made it, with the result of its checks; null for a call of anybody else, and for a call whose content
   * was purged (`ops:ai-purge`): every call is made with its content row, so a call with none had it deleted, and what is left of it
   * is metadata that shows no summary.
   */
  async findOwned(id: string, actorAppUserId: string, tx?: DbTx): Promise<InvocationRecord | null> {
    const row = await (tx ?? this.prisma).aiInvocation.findFirst({
      where: { id, actorAppUserId, feature: 'ACCESS_REQUEST_QUEUE_SUMMARY', content: { isNot: null } },
      select: {
        id: true,
        organizationId: true,
        feature: true,
        actorAppUserId: true,
        actorEmployeeId: true,
        status: true,
        providerMode: true,
        sourceRevision: true,
        errorCode: true,
        createdAt: true,
        startedAt: true,
        content: { select: { result: true } },
      },
    });
    if (!row) return null;
    const { content, ...invocation } = row;

    const result = aiInvocationResultJson.decode(content?.result ?? null);
    if (result !== null && !('total' in result)) {
      throw new JsonColumnShapeError('ai_invocation_contents', 'result', [{ code: 'custom', path: [] }]);
    }
    return { ...invocation, result };
  }
}
