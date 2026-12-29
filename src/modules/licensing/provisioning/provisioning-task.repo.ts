import { Injectable } from '@nestjs/common';
import { toDateColumn, type BusinessDate } from '../../../core/business-date';
import { Prisma } from '../../../generated/prisma/client';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { DbTx } from '../../../infrastructure/database/transaction-runner';
import type {
  AccessState,
  ProvisioningChannel,
  ProvisioningFailureKind,
  ProvisioningTaskStatus,
  RevocationCompletion,
  RevocationSource,
} from '../public/licensing.types';
import type { GrantTaskRef } from '../public/licensing-open-grants.types';
import { SUMMARY_SELECT, WITH_ASSIGNMENT, toRecord, type ProvisioningTaskRecord } from './provisioning-task.types';

export interface TaskPageFilter {
  channel?: ProvisioningChannel;
  status?: ProvisioningTaskStatus;
  /** `true`: only the revocations that may be taken today (no day not before, or it has come), and every grant/extend; `false`: only those still in their grace. */
  claimableOn?: { today: BusinessDate; claimable: boolean };
  /** `true`: only the tasks past their due day that are not over (completed, cancelled or closed as failed); `false`: all the others. */
  overdueOn?: { today: BusinessDate; overdue: boolean };
  /** Only the tasks whose beneficiary employee is among these ids. */
  beneficiaryEmployeeIds?: readonly string[];
  /** Additional task ids explicitly included in the caller's scope (e.g., active unplaced-work designations). */
  includeTaskIds?: readonly string[];
  skip: number;
  take: number;
}

/** The tasks that need no more work: a task of these statuses is never late. */
const OVER = ['COMPLETED', 'CANCELLED', 'CLOSED_FAILED'] as const;

/**
 * Late (`QĐ-110c`, `TC-1007`): a due day before today on a task that is not over. The others are written out, not negated, so a task with no due day
 * (an older grant without `due_on`, an extension, or a revocation nobody gave one) is among them: a negation would drop the row whose due day is NULL.
 */
function overdueWhere(overdue: { today: BusinessDate; overdue: boolean }): Prisma.ProvisioningTaskWhereInput {
  const today = toDateColumn(overdue.today);

  return overdue.overdue
    ? { dueOn: { lt: today }, status: { notIn: [...OVER] } }
    : { OR: [{ dueOn: null }, { dueOn: { gte: today } }, { status: { in: [...OVER] } }] };
}

function scopeWhere(filter: TaskPageFilter): Prisma.ProvisioningTaskWhereInput | null {
  const hasBeneficiaries = filter.beneficiaryEmployeeIds !== undefined;
  const includeIds = filter.includeTaskIds ?? [];
  if (!hasBeneficiaries && includeIds.length === 0) return null;

  const branches: Prisma.ProvisioningTaskWhereInput[] = [];
  if (filter.beneficiaryEmployeeIds && filter.beneficiaryEmployeeIds.length > 0) {
    branches.push({ assignment: { employeeId: { in: [...filter.beneficiaryEmployeeIds] } } });
  }
  if (includeIds.length > 0) {
    branches.push({ id: { in: [...includeIds] } });
  }
  if (branches.length === 0) return { assignment: { employeeId: { in: [] } } };

  return branches.length === 1 ? branches[0] : { OR: branches };
}

/** The conditions of one page of the queue: the plain ones side by side, the ones made of alternatives each in its own `AND`. */
function pageWhere(filter: TaskPageFilter): Prisma.ProvisioningTaskWhereInput {
  const and: Prisma.ProvisioningTaskWhereInput[] = [];
  if (filter.claimableOn) {
    const today = toDateColumn(filter.claimableOn.today);
    and.push(
      filter.claimableOn.claimable
        ? { OR: [{ notBefore: null }, { notBefore: { lte: today } }] }
        : { notBefore: { gt: today } },
    );
  }
  if (filter.overdueOn) and.push(overdueWhere(filter.overdueOn));
  const scope = scopeWhere(filter);
  if (scope) and.push(scope);

  return {
    ...(filter.channel ? { channel: filter.channel } : {}),
    ...(filter.status ? { status: filter.status } : {}),
    ...(and.length > 0 ? { AND: and } : {}),
  };
}

/**
 * What a task that waits in the queue again cannot carry (the status check of the table: no taker, no failed day or person, no
 * retry time). A hand-off clears only this: the last error, the kind and the reason of the failure and the tries made stay with the
 * task for the person who takes it; the table asks only that the kind and the reason come together.
 */
const QUEUED_AGAIN = {
  claimedByAppUserId: null,
  claimedAt: null,
  failedByAppUserId: null,
  failedAt: null,
  nextRetryAt: null,
} as const;

/** Everything a failed task carries, cleared when the decision is to try it again on its channel. */
const CLEARED = { ...QUEUED_AGAIN, failureKind: null, failureReason: null, lastError: null, attempts: 0 } as const;

/**
 * The one writer of `provisioning_tasks`. A task is made once with its assignment and then only moves forward: taken,
 * then completed or failed; a completed task is final and the database refuses any change to it.
 */
@Injectable()
export class ProvisioningTaskRepo {
  constructor(private readonly prisma: PrismaService) {}

  async insert(
    tx: DbTx,
    input: {
      organizationId: string;
      assignmentId: string;
      channel: ProvisioningChannel;
      requestId: string;
      defaultResponsibleEmployeeId: string | null;
      createdByAppUserId: string;
      /** The tries the task gets, from the retries the configuration allows now. */
      maxAttempts: number;
      /** What was bought with the grant (a K1 seat, or a pool that had nothing free); absent when the seat comes from the pool. */
      purchase?: { kind: 'POOL_TOP_UP' | 'KEY_PURCHASE' | 'K1_SUBSCRIPTION'; reason: string | null; purchasedAt: Date };
      /** A grant unless said: the extension of a right whose renewal was approved answers for its request the same way. */
      kind?: 'GRANT' | 'EXTEND';
      /** SLA due date for `GRANT` tasks (`TC-1007`); ignored for `EXTEND`. */
      dueOn?: BusinessDate;
    },
  ): Promise<ProvisioningTaskRecord> {
    const { purchase, kind, dueOn, ...task } = input;
    const resolvedKind = kind ?? 'GRANT';
    const row = await tx.provisioningTask.create({
      data: {
        ...task,
        kind: resolvedKind,
        ...(dueOn && resolvedKind === 'GRANT' ? { dueOn: toDateColumn(dueOn) } : {}),
        ...(purchase && {
          purchaseKind: purchase.kind,
          purchaseReason: purchase.reason,
          purchasedAt: purchase.purchasedAt,
        }),
      },
      include: WITH_ASSIGNMENT,
    });

    return toRecord(row);
  }

  /**
   * The grant task a request already has for a person that was neither cancelled nor closed as failed (a task that is over without a seat
   * is no answer to a second press), the newest first; `employeeId` names the person of a request for a group, whose line each task answers
   * for. Null when there is none.
   */
  async findGrantOf(requestId: string, employeeId?: string, tx?: DbTx): Promise<ProvisioningTaskRecord | null> {
    const row = await (tx ?? this.prisma).provisioningTask.findFirst({
      where: {
        kind: 'GRANT',
        requestId,
        status: { notIn: ['CANCELLED', 'CLOSED_FAILED'] },
        ...(employeeId === undefined ? {} : { assignment: { employeeId } }),
      },
      include: WITH_ASSIGNMENT,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });

    return row ? toRecord(row) : null;
  }

  /** Locks the latest non-void grant task of `requestId` (`FOR UPDATE`, tier 3a) inside `tx` (`FIX-W3` W-7 / P20). */
  async lockGrantOf(tx: DbTx, requestId: string): Promise<ProvisioningTaskRecord | null> {
    await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM provisioning_tasks
       WHERE kind = 'GRANT' AND request_id = ${requestId}::uuid AND status NOT IN ('CANCELLED', 'CLOSED_FAILED')
       ORDER BY created_at DESC, id DESC
       LIMIT 1
       FOR UPDATE`;

    return this.findGrantOf(requestId, undefined, tx);
  }

  async find(id: string, tx?: DbTx): Promise<ProvisioningTaskRecord | null> {
    const row = await (tx ?? this.prisma).provisioningTask.findUnique({ where: { id }, include: WITH_ASSIGNMENT });

    return row ? toRecord(row) : null;
  }

  async findInOrganization(id: string, organizationId: string): Promise<ProvisioningTaskRecord | null> {
    const row = await this.prisma.provisioningTask.findFirst({
      where: { id, organizationId },
      include: WITH_ASSIGNMENT,
    });
    return row ? toRecord(row) : null;
  }

  /** The task, locked `FOR UPDATE` for the rest of the transaction, so two people working it queue; or null. */
  async lock(tx: DbTx, id: string): Promise<ProvisioningTaskRecord | null> {
    const locked = await tx.$queryRaw<
      { id: string }[]
    >`SELECT id FROM provisioning_tasks WHERE id = ${id}::uuid FOR UPDATE`;
    if (locked.length === 0) return null;

    return this.find(id, tx);
  }

  /**
   * A task in progress carries no failure kind or reason (the status check of the table), so a task handed off with them sheds both
   * when a person takes it; its last error and its tries stay, and the audit event of the failure keeps the rest.
   */
  async markClaimed(tx: DbTx, id: string, appUserId: string, now: Date): Promise<void> {
    await tx.provisioningTask.update({
      where: { id },
      data: {
        status: 'IN_PROGRESS',
        claimedByAppUserId: appUserId,
        claimedAt: now,
        failureKind: null,
        failureReason: null,
      },
    });
  }

  async markCompleted(tx: DbTx, id: string, appUserId: string, evidence: string | null, now: Date): Promise<void> {
    await tx.provisioningTask.update({
      where: { id },
      data: {
        status: 'COMPLETED',
        completedByAppUserId: appUserId,
        completedAt: now,
        evidence,
      },
    });
  }

  async markFailed(tx: DbTx, id: string, appUserId: string, reason: string, now: Date): Promise<void> {
    await tx.provisioningTask.update({
      where: { id },
      data: {
        status: 'FAILED',
        failedByAppUserId: appUserId,
        failedAt: now,
        failureReason: reason,
        failureKind: 'NOT_DONE',
      },
    });
  }

  /**
   * What the connector reports of a failed try: the task waits for its next try (a temporary failure with retries left)
   * or goes to the failure queue. The tries made and the technical detail of the last error stay on the task.
   */
  async markFailureRecorded(
    tx: DbTx,
    id: string,
    input:
      | { next: 'RETRY_SCHEDULED'; attempts: number; lastError: string; nextRetryAt: Date }
      | {
          next: 'FAILED';
          kind: ProvisioningFailureKind;
          attempts: number;
          lastError: string;
          reason: string;
          now: Date;
        },
  ): Promise<void> {
    await tx.provisioningTask.update({
      where: { id },
      data:
        input.next === 'RETRY_SCHEDULED'
          ? {
              status: 'RETRY_SCHEDULED',
              failureKind: 'TRANSIENT',
              attempts: input.attempts,
              lastError: input.lastError,
              nextRetryAt: input.nextRetryAt,
              claimedByAppUserId: null,
              claimedAt: null,
            }
          : {
              status: 'FAILED',
              failureKind: input.kind,
              attempts: input.attempts,
              lastError: input.lastError,
              failedAt: input.now,
              failureReason: input.reason,
              nextRetryAt: null,
            },
    });
  }

  /** The decision to try again: the task is queued again on its channel with no trace of the failure but the audit. */
  async markRetried(tx: DbTx, id: string): Promise<void> {
    await tx.provisioningTask.update({ where: { id }, data: { status: 'QUEUED', ...CLEARED } });
  }

  /**
   * The decision to hand a connector task to a person: it is queued again, by hand, with who handed it and when. No evidence is
   * written (it is asked when the manual work completes, F08); the last error, the failure kind and reason and the tries made are kept.
   */
  async markHandedOff(tx: DbTx, id: string, appUserId: string, now: Date): Promise<void> {
    await tx.provisioningTask.update({
      where: { id },
      data: {
        status: 'QUEUED',
        channel: 'MANUAL',
        ...QUEUED_AGAIN,
        handedOffByAppUserId: appUserId,
        handedOffAt: now,
      },
    });
  }

  /** The decision to close a failed task: the end of it. The failure it closes stays on the task. */
  async markClosedFailed(tx: DbTx, id: string, appUserId: string, reason: string, now: Date): Promise<void> {
    await tx.provisioningTask.update({
      where: { id },
      data: { status: 'CLOSED_FAILED', closedByAppUserId: appUserId, closedAt: now, closeReason: reason },
    });
  }

  /**
   * The grant task of a request, locked `FOR UPDATE` until the transaction ends, or null when the request has none. A request
   * for one person has at most one: its grant makes one assignment and one task. A request for a group has one for each person,
   * so the task is the one of the seat of that person (`employeeId`). The task that extends the right of a renewal (`EXTEND`,
   * `BR-MF1-08d`) answers for its request the same way, so it is the one found for a renewal.
   */
  async lockGrantOfRequest(tx: DbTx, requestId: string, employeeId?: string): Promise<ProvisioningTaskRecord | null> {
    const locked =
      employeeId === undefined
        ? await tx.$queryRaw<
            { id: string }[]
          >`SELECT id FROM provisioning_tasks WHERE request_id = ${requestId}::uuid AND kind IN ('GRANT', 'EXTEND') ORDER BY created_at DESC LIMIT 1 FOR UPDATE`
        : await tx.$queryRaw<{ id: string }[]>`SELECT t.id FROM provisioning_tasks t
            JOIN license_assignments a ON a.id = t.assignment_id
           WHERE t.request_id = ${requestId}::uuid AND t.kind IN ('GRANT', 'EXTEND') AND a.employee_id = ${employeeId}::uuid
           ORDER BY t.created_at DESC LIMIT 1 FOR UPDATE OF t`;
    if (locked.length === 0) return null;

    return this.find(locked[0].id, tx);
  }

  /** Reads the latest `GRANT`/`EXTEND` task of a request (or group line) without locking, for transfer preview. */
  async findGrantRefOfRequest(tx: DbTx, requestId: string, employeeId?: string): Promise<GrantTaskRef | null> {
    const row = await tx.provisioningTask.findFirst({
      where: { requestId, kind: { in: ['GRANT', 'EXTEND'] }, ...(employeeId ? { assignment: { employeeId } } : {}) },
      select: {
        id: true,
        kind: true,
        status: true,
        assignmentId: true,
        assignment: { select: { subscriptionId: true } },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
    return row
      ? {
          taskId: row.id,
          kind: row.kind === 'EXTEND' ? 'EXTEND' : 'GRANT',
          status: row.status,
          assignmentId: row.assignmentId,
          subscriptionId: row.assignment.subscriptionId,
        }
      : null;
  }

  /** Locks the latest `GRANT`/`EXTEND` task per `(requestId, employeeId?)` ordered by `t.id ASC` (`FOR UPDATE OF t`, tier 3a, §14.2). */
  async lockGrantsOfRequests(
    tx: DbTx,
    refs: readonly { requestId: string; employeeId?: string }[],
  ): Promise<Map<string, GrantTaskRef>> {
    if (refs.length === 0) return new Map();
    const requestIds = refs.map((ref) => ref.requestId);
    const employeeIds = refs.map((ref) => ref.employeeId ?? null);
    const rows = await tx.$queryRaw<(GrantTaskRef & { requestId: string })[]>`
      WITH wanted AS (SELECT * FROM unnest(${requestIds}::uuid[], ${employeeIds}::uuid[]) AS w(request_id, employee_id)),
      latest AS (
        SELECT DISTINCT ON (w.request_id) t.id FROM wanted w
        JOIN provisioning_tasks t ON t.request_id = w.request_id AND t.kind IN ('GRANT', 'EXTEND')
        JOIN license_assignments a ON a.id = t.assignment_id
        WHERE w.employee_id IS NULL OR a.employee_id = w.employee_id
        ORDER BY w.request_id, t.created_at DESC, t.id DESC
      )
      SELECT t.id AS "taskId", t.request_id AS "requestId", t.kind::text AS "kind", t.status::text AS "status",
             t.assignment_id AS "assignmentId", a.subscription_id AS "subscriptionId"
        FROM provisioning_tasks t JOIN license_assignments a ON a.id = t.assignment_id
       WHERE t.id IN (SELECT id FROM latest) ORDER BY t.id ASC FOR UPDATE OF t`;
    return new Map(rows.map(({ requestId, ...ref }) => [requestId, ref]));
  }

  /** Reads the latest `GRANT` task status of an assignment without locking (`ORDER BY created_at DESC LIMIT 1`, §14.1). */
  async latestGrantOfAssignment(tx: DbTx, assignmentId: string): Promise<ProvisioningTaskStatus | null> {
    const row = await tx.provisioningTask.findFirst({
      where: { assignmentId, kind: 'GRANT' },
      select: { status: true },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
    return row?.status ?? null;
  }

  /**
   * The cancellation of a task whose request was withdrawn or cancelled on transfer effective day: the end of it. A failure
   * it had stays on the task, but a cancelled task waits for no try (`provisioning_tasks_status_columns`), so the moment of
   * the next one goes. `appUserId` is null when cancelled automatically by `SYSTEM` (`TRANSFER_EFFECTIVE`).
   */
  async markCancelled(tx: DbTx, id: string, appUserId: string | null, reason: string, now: Date): Promise<void> {
    await tx.provisioningTask.update({
      where: { id },
      data: {
        status: 'CANCELLED',
        closedByAppUserId: appUserId,
        closedAt: now,
        closeReason: reason,
        nextRetryAt: null,
      },
    });
  }

  /** A revocation of a seat: queued for a person, with the source that opened it. It has no request. */
  async insertRevocation(
    tx: DbTx,
    input: {
      organizationId: string;
      assignmentId: string;
      source: RevocationSource;
      defaultResponsibleEmployeeId: string | null;
      /** An account, or the system (T-10): exactly one, as the CHECK of the table says. */
      creator: { appUserId: string } | { system: true };
      maxAttempts: number;
    },
  ): Promise<ProvisioningTaskRecord> {
    const row = await tx.provisioningTask.create({
      data: {
        organizationId: input.organizationId,
        assignmentId: input.assignmentId,
        kind: 'REVOKE',
        channel: 'MANUAL',
        revocationSource: input.source,
        defaultResponsibleEmployeeId: input.defaultResponsibleEmployeeId,
        ...('system' in input.creator
          ? { createdBySystem: true, createdByAppUserId: null }
          : { createdByAppUserId: input.creator.appUserId }),
        maxAttempts: input.maxAttempts,
      },
      include: WITH_ASSIGNMENT,
    });

    return toRecord(row);
  }

  /**
   * The revocation of a seat that is still alive (not closed as failed, not cancelled; a completed one is alive too: it ended
   * the seat), locked `FOR UPDATE` until the transaction ends, or null when the seat has none.
   */
  async lockLiveRevocation(tx: DbTx, assignmentId: string): Promise<ProvisioningTaskRecord | null> {
    const locked = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM provisioning_tasks
       WHERE assignment_id = ${assignmentId}::uuid AND kind = 'REVOKE' AND status NOT IN ('CLOSED_FAILED', 'CANCELLED')
       FOR UPDATE`;
    if (locked.length === 0) return null;

    return this.find(locked[0].id, tx);
  }

  /** Whether a task of revocation is working the assignment (not closed as failed, not cancelled), read without a lock. */
  async hasLiveRevocation(tx: DbTx, assignmentId: string): Promise<boolean> {
    return (await this.findLiveRevocationId(tx, assignmentId)) !== null;
  }

  /** Lowest id of a live revocation task (including COMPLETED, excluding CLOSED_FAILED/CANCELLED), read without a lock. */
  async findLiveRevocationId(tx: DbTx, assignmentId: string): Promise<string | null> {
    const row = await tx.provisioningTask.findFirst({
      where: { assignmentId, kind: 'REVOKE', status: { notIn: ['CLOSED_FAILED', 'CANCELLED'] } },
      select: { id: true },
      orderBy: { id: 'asc' },
    });

    return row?.id ?? null;
  }

  /** What the reasons that stand ask of a revocation now: the day not before and the due day, as the policy reads them from the reasons. */
  async markTiming(
    tx: DbTx,
    id: string,
    timing: { dueOn: BusinessDate | null; notBefore: BusinessDate | null },
  ): Promise<void> {
    await tx.provisioningTask.update({
      where: { id },
      data: {
        dueOn: timing.dueOn ? toDateColumn(timing.dueOn) : null,
        notBefore: timing.notBefore ? toDateColumn(timing.notBefore) : null,
      },
    });
  }

  /** The completion of a revocation: who did it, the evidence, how it was done and what is known of the access. */
  async markRevocationCompleted(
    tx: DbTx,
    id: string,
    appUserId: string,
    input: {
      completion: RevocationCompletion;
      evidence: string | null;
      note: string | null;
      paidThroughOn: BusinessDate | null;
      accessState: AccessState | null;
      accessCutOn: BusinessDate | null;
      accessEvidence: string | null;
    },
    now: Date,
  ): Promise<void> {
    await tx.provisioningTask.update({
      where: { id },
      data: {
        status: 'COMPLETED',
        completedByAppUserId: appUserId,
        completedAt: now,
        evidence: input.evidence,
        completion: input.completion,
        completionNote: input.note,
        paidThroughOn: input.paidThroughOn ? toDateColumn(input.paidThroughOn) : null,
        accessState: input.accessState,
        accessCutOn: input.accessCutOn ? toDateColumn(input.accessCutOn) : null,
        accessEvidence: input.accessEvidence,
      },
    });
  }

  /** The one change a completed revocation takes: its access, left to run to the end of the paid period, was cut on a day. */
  async markAccessCut(
    tx: DbTx,
    id: string,
    input: { accessCutOn: BusinessDate; accessEvidence: string | null },
  ): Promise<void> {
    await tx.provisioningTask.update({
      where: { id },
      data: {
        accessState: 'CUT',
        accessCutOn: toDateColumn(input.accessCutOn),
        accessEvidence: input.accessEvidence,
      },
    });
  }

  /**
   * One page of the queue as summaries, the oldest first, and the total for the same filter, from one snapshot. The
   * evidence, the last error, the failure reason, the hand-off evidence and the close reason (long text a detail shows)
   * are not selected (`LD-08`); the record carries them as null.
   */
  async page(filter: TaskPageFilter): Promise<{ items: ProvisioningTaskRecord[]; total: number }> {
    const where = pageWhere(filter);

    return this.prisma.$transaction(
      async (tx) => {
        const rows = await tx.provisioningTask.findMany({
          where,
          select: SUMMARY_SELECT,
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
          skip: filter.skip,
          take: filter.take,
        });

        return {
          items: rows.map((row) =>
            toRecord({
              ...row,
              evidence: null,
              lastError: null,
              failureReason: null,
              handOffEvidence: null,
              closeReason: null,
              accessEvidence: null,
              completionNote: null,
              // Not part of the record: the checklist of a K1 revocation is read by its own group, for the card of a detail only.
              k1Checklist: null,
            }),
          ),
          total: await tx.provisioningTask.count({ where }),
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }

  /** Finds open (`QUEUED`/`IN_PROGRESS`) `GRANT` tasks matching any `(requestId, beneficiaryEmployeeId)` for `planId`. */
  async findOpenGrantTasksForItems(
    tx: DbTx,
    items: readonly { requestId: string; beneficiaryEmployeeId: string }[],
    planId: string,
  ): Promise<Array<{ taskId: string; requestId: string; employeeId: string; status: 'QUEUED' | 'IN_PROGRESS' }>> {
    if (items.length === 0) return [];
    const requestIds = [...new Set(items.map((item) => item.requestId))];
    const employeeIds = [...new Set(items.map((item) => item.beneficiaryEmployeeId))];
    const rows = await tx.provisioningTask.findMany({
      where: {
        kind: 'GRANT',
        status: { in: ['QUEUED', 'IN_PROGRESS'] },
        requestId: { in: requestIds },
        assignment: { planId, employeeId: { in: employeeIds } },
      },
      select: {
        id: true,
        requestId: true,
        status: true,
        assignment: { select: { employeeId: true } },
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });

    return rows.flatMap((row) =>
      row.requestId === null
        ? []
        : [
            {
              taskId: row.id,
              requestId: row.requestId,
              employeeId: row.assignment.employeeId,
              status: row.status as 'QUEUED' | 'IN_PROGRESS',
            },
          ],
    );
  }

  /** Counts all open (`QUEUED`/`IN_PROGRESS`) `GRANT` tasks for `planId`. */
  countPendingGrantTasksOfPlan(tx: DbTx, planId: string): Promise<number> {
    return tx.provisioningTask.count({
      where: { kind: 'GRANT', status: { in: ['QUEUED', 'IN_PROGRESS'] }, assignment: { planId } },
    });
  }
}
