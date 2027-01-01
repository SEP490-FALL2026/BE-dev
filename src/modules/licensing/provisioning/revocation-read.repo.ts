import { Injectable } from '@nestjs/common';
import { fromDateColumn, toDateColumn, type BusinessDate } from '../../../core/business-date';
import { Prisma } from '../../../generated/prisma/client';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { NOT_PENDING_IN_PLACE, SQL_NOT_PENDING_IN_PLACE } from '../seat-history/in-place-switch-pending.policy';
import type { HeldSoftware, ProvisioningTaskStatus, RevocationSource } from '../public/licensing.types';

export interface PersonalSeatRow {
  assignmentId: string;
  employeeId: string;
  planId: string;
  subscriptionId: string | null;
  grantReason: string | null;
  effectiveFrom: BusinessDate;
  grantedOn: BusinessDate | null;
  validUntil: BusinessDate | null;
  revocation: { taskId: string; status: ProvisioningTaskStatus; source: RevocationSource } | null;
}

/** A seat the person holds today, as the department head reads it: which plan, since when, until when. */
export interface HeldSeatRow {
  assignmentId: string;
  planId: string;
  effectiveFrom: BusinessDate;
  validUntil: BusinessDate | null;
  revocation: HeldSoftware['revocation'];
}

export interface TerminatingRow {
  taskId: string;
  assignmentId: string;
  employeeId: string;
  planId: string;
  subscriptionId: string | null;
  accessUntil: BusinessDate;
}

/**
 * What the lists of revocation read of the assignments and the tasks together: a read of two tables that no write goes
 * through (the writers are `AssignmentRepo` and `ProvisioningTaskRepo`). Each read is a fixed number of statements, however
 * many seats or people it covers.
 */
@Injectable()
export class RevocationReadRepo {
  constructor(private readonly prisma: PrismaService) {}

  async listRevocationsOfReference(tx: DbTx, input: { source: RevocationSource; referenceId: string }) {
    const rows = await tx.provisioningTask.findMany({
      where: {
        kind: 'REVOKE',
        status: { notIn: ['CANCELLED', 'CLOSED_FAILED'] },
        reasons: { some: { ...input, withdrawnAt: null } },
      },
      select: { id: true, assignmentId: true, status: true },
      orderBy: [{ assignmentId: 'asc' }, { id: 'asc' }],
    });
    return rows.map(({ id, assignmentId, status }) => ({ taskId: id, assignmentId, status }));
  }

  /** The personal seats a person holds on `day` or will (not failed, not cancelled, not yet ended), with the revocation of each. */
  async personalSeatsOf(employeeId: string, day: BusinessDate, tx?: DbTx): Promise<PersonalSeatRow[]> {
    const rows = await (tx ?? this.prisma).licenseAssignment.findMany({
      where: {
        employeeId,
        kind: 'PERSONAL',
        failedAt: null,
        cancelledAt: null,
        OR: [{ validUntil: null }, { validUntil: { gt: toDateColumn(day) } }],
        ...NOT_PENDING_IN_PLACE,
      },
      select: {
        id: true,
        employeeId: true,
        planId: true,
        subscriptionId: true,
        reason: true,
        validFrom: true,
        grantedOn: true,
        validUntil: true,
        provisioningTasks: {
          // Under way only while a reason that was not withdrawn asks for it (a withdrawn reason is read nowhere).
          where: {
            kind: 'REVOKE',
            status: { notIn: ['CLOSED_FAILED', 'CANCELLED'] },
            reasons: { some: { withdrawnAt: null } },
          },
          select: { id: true, status: true, revocationSource: true },
        },
      },
      orderBy: [{ validFrom: 'asc' }, { id: 'asc' }],
    });

    return rows.map((row) => {
      const task = row.provisioningTasks[0];

      return {
        assignmentId: row.id,
        employeeId: row.employeeId,
        planId: row.planId,
        subscriptionId: row.subscriptionId,
        grantReason: row.reason,
        effectiveFrom: fromDateColumn(row.validFrom),
        grantedOn: row.grantedOn ? fromDateColumn(row.grantedOn) : null,
        validUntil: row.validUntil ? fromDateColumn(row.validUntil) : null,
        revocation:
          task && task.revocationSource
            ? { taskId: task.id, status: task.status, source: task.revocationSource }
            : null,
      };
    });
  }

  /**
   * The personal seats a person holds on `day` (begun, not failed, not cancelled, not yet ended), one page and the total. They share
   * one snapshot when the caller has no transaction of its own, and the page reads only what the answer shows (`API-LIST-DETAIL.1`).
   */
  async heldPage(
    employeeId: string,
    day: BusinessDate,
    page: { skip: number; take: number },
    tx?: DbTx,
  ): Promise<{ items: HeldSeatRow[]; total: number }> {
    const where = {
      employeeId,
      kind: 'PERSONAL' as const,
      failedAt: null,
      cancelledAt: null,
      validFrom: { lte: toDateColumn(day) },
      OR: [{ validUntil: null }, { validUntil: { gt: toDateColumn(day) } }],
      ...NOT_PENDING_IN_PLACE,
    };
    const read = async (db: DbTx) => {
      const rows = await db.licenseAssignment.findMany({
        where,
        select: { id: true, planId: true, validFrom: true, validUntil: true },
        orderBy: [{ validFrom: 'asc' }, { id: 'asc' }],
        skip: page.skip,
        take: page.take,
      });
      const revocations = await this.heldRevocations(
        db,
        rows.map((row) => row.id),
      );

      return {
        items: rows.map((row) => ({
          assignmentId: row.id,
          planId: row.planId,
          effectiveFrom: fromDateColumn(row.validFrom),
          validUntil: row.validUntil ? fromDateColumn(row.validUntil) : null,
          revocation: revocations.get(row.id) ?? null,
        })),
        total: await db.licenseAssignment.count({ where }),
      };
    };

    return tx
      ? read(tx)
      : this.prisma.$transaction(read, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
  }

  private async heldRevocations(db: DbTx, assignmentIds: readonly string[]) {
    const revocations = new Map<string, NonNullable<HeldSoftware['revocation']>>();
    if (assignmentIds.length === 0) return revocations;

    const rows = await db.$queryRaw<{ assignmentId: string; source: RevocationSource; dueOn: Date | null }[]>`
      SELECT DISTINCT ON (task.assignment_id) task.assignment_id AS "assignmentId", reason.source,
             reason.due_on AS "dueOn"
      FROM provisioning_tasks task
      JOIN provisioning_task_reasons reason ON reason.task_id = task.id AND reason.withdrawn_at IS NULL
      WHERE task.kind = 'REVOKE' AND task.status NOT IN ('COMPLETED', 'CANCELLED', 'CLOSED_FAILED')
        AND task.assignment_id IN (${Prisma.join(assignmentIds.map((id) => Prisma.sql`${id}::uuid`))})
      ORDER BY task.assignment_id, reason.due_on ASC NULLS LAST, reason.created_at, reason.id
    `;

    for (const row of rows) {
      revocations.set(row.assignmentId, {
        source: row.source,
        dueOn: row.dueOn === null ? null : fromDateColumn(row.dueOn),
      });
    }
    return revocations;
  }

  /** How many personal seats each of these people holds on `day` or will, in one statement (the people with none are absent). */
  async countPersonalSeats(employeeIds: readonly string[], day: BusinessDate, tx?: DbTx): Promise<Map<string, number>> {
    return this.countDepartureRights(employeeIds, day, { withoutCompletedTask: false }, tx);
  }

  /**
   * How many personal seats each of these people holds on `day` or will that have **no task of revocation completed**, in one statement (the
   * people with none are absent): the seats nobody has opened a task for and those whose task waits, runs or failed. What the late rights of
   * a departure are counted by (`QĐ-110c`); the seats are the ones `personalSeatsOf` reads, so the two never disagree.
   */
  async countPersonalSeatsWithoutCompletedTask(
    employeeIds: readonly string[],
    day: BusinessDate,
    tx?: DbTx,
  ): Promise<Map<string, number>> {
    return this.countDepartureRights(employeeIds, day, { withoutCompletedTask: true }, tx);
  }

  /** Counts the personal rights still to revoke for one employee, grouped by their plan. */
  countPersonalSeatsByPlanWithoutCompletedTask(
    employeeId: string,
    day: BusinessDate,
    tx?: DbTx,
  ): Promise<Map<string, number>> {
    return this.countDepartureRights([employeeId], day, { withoutCompletedTask: true, groupBy: 'plan' }, tx);
  }

  /** Count only the last held assignment of each contiguous same-holder subscription renewal chain. */
  private async countDepartureRights(
    employeeIds: readonly string[],
    day: BusinessDate,
    filter: { withoutCompletedTask: boolean; groupBy?: 'plan' },
    tx?: DbTx,
  ): Promise<Map<string, number>> {
    if (employeeIds.length === 0) return new Map();
    const incomplete = filter.withoutCompletedTask
      ? Prisma.sql`AND NOT EXISTS (
      SELECT 1 FROM provisioning_tasks t WHERE t.assignment_id = a.id AND t.kind = 'REVOKE' AND t.status = 'COMPLETED'
    )`
      : Prisma.empty;
    const stillRevoking = filter.withoutCompletedTask
      ? Prisma.sql`OR EXISTS (
        SELECT 1 FROM provisioning_tasks t JOIN provisioning_task_reasons r ON r.task_id = t.id
         WHERE t.assignment_id = a.id AND t.kind = 'REVOKE' AND r.withdrawn_at IS NULL
           AND t.status IN ('QUEUED', 'RETRY_SCHEDULED', 'IN_PROGRESS', 'FAILED')
      )`
      : Prisma.empty;
    const group = filter.groupBy === 'plan' ? Prisma.sql`a.plan_id` : Prisma.sql`a.employee_id`;
    const rows = await (tx ?? this.prisma).$queryRaw<{ group_id: string; total: number }[]>`
      SELECT ${group}::text AS group_id, count(*)::int AS total
        FROM license_assignments a
       WHERE a.employee_id = ANY(${[...employeeIds]}::uuid[])
         AND a.kind = 'PERSONAL' AND a.failed_at IS NULL AND a.cancelled_at IS NULL
         AND (a.valid_until IS NULL OR a.valid_until > ${day}::date ${stillRevoking})
         AND ${SQL_NOT_PENDING_IN_PLACE}
         AND NOT EXISTS (
           SELECT 1 FROM license_assignments successor
            WHERE successor.predecessor_id = a.id AND successor.valid_from = a.valid_until
              AND successor.employee_id = a.employee_id AND successor.kind = 'PERSONAL'
              AND successor.source = 'RENEWAL_CARRY' AND successor.failed_at IS NULL AND successor.cancelled_at IS NULL
         )
         ${incomplete}
       GROUP BY ${group}`;

    return new Map(rows.map((row) => [row.group_id, row.total]));
  }

  /** Returns the plan and subscription of a live assignment for in-place upgrade scope checks (`SPEC M6 §3`). */
  async findSwitchSource(
    tx: DbTx,
    assignmentId: string,
  ): Promise<{ assignmentId: string; planId: string; subscriptionId: string | null } | null> {
    const row = await tx.licenseAssignment.findUnique({
      where: { id: assignmentId },
      select: { id: true, planId: true, subscriptionId: true },
    });
    if (!row) return null;

    return { assignmentId: row.id, planId: row.planId, subscriptionId: row.subscriptionId };
  }

  /**
   * Which of these seats have a revocation under way or done (a task of the kind that is not cancelled and not closed as failed)
   * that was asked for with one of these sources and this reference, whatever else asked for it too. One statement.
   */
  async openedByReference(
    sources: readonly RevocationSource[],
    referenceId: string,
    assignmentIds: readonly string[],
    tx?: DbTx,
  ): Promise<Set<string>> {
    if (assignmentIds.length === 0) return new Set();
    const rows = await (tx ?? this.prisma).provisioningTask.findMany({
      where: {
        kind: 'REVOKE',
        status: { notIn: ['CLOSED_FAILED', 'CANCELLED'] },
        assignmentId: { in: [...assignmentIds] },
        reasons: { some: { source: { in: [...sources] }, referenceId, withdrawnAt: null } },
      },
      select: { assignmentId: true },
    });

    return new Set(rows.map((row) => row.assignmentId));
  }

  /** The K1 seats of these people whose renewal is cancelled and whose access runs on past `day`. */
  async terminatingOf(employeeIds: readonly string[], day: BusinessDate, tx?: DbTx): Promise<TerminatingRow[]> {
    if (employeeIds.length === 0) return [];
    const rows = await (tx ?? this.prisma).provisioningTask.findMany({
      where: {
        kind: 'REVOKE',
        status: 'COMPLETED',
        accessState: 'UNTIL_PAID_END',
        assignment: { employeeId: { in: [...employeeIds] }, validUntil: { gt: toDateColumn(day) } },
      },
      select: {
        id: true,
        assignment: { select: { id: true, employeeId: true, planId: true, subscriptionId: true, validUntil: true } },
      },
      orderBy: [{ assignment: { validUntil: 'asc' } }, { id: 'asc' }],
    });

    return rows.flatMap((row) =>
      row.assignment.validUntil
        ? [
            {
              taskId: row.id,
              assignmentId: row.assignment.id,
              employeeId: row.assignment.employeeId,
              planId: row.assignment.planId,
              subscriptionId: row.assignment.subscriptionId,
              accessUntil: fromDateColumn(row.assignment.validUntil),
            },
          ]
        : [],
    );
  }

  /**
   * Finds the latest closed-failed revocation task of an assignment that carries an active reason
   * matching the given source and reference, or null when none exists.
   */
  async findClosedFailedRevocationFor(
    tx: DbTx,
    assignmentId: string,
    source: RevocationSource,
    referenceId: string | null,
  ): Promise<{ id: string; closedAt: Date | null; dueOn: BusinessDate | null } | null> {
    const row = await tx.provisioningTask.findFirst({
      where: {
        assignmentId,
        kind: 'REVOKE',
        status: 'CLOSED_FAILED',
        reasons: { some: { source, referenceId, withdrawnAt: null } },
      },
      select: { id: true, closedAt: true, dueOn: true },
      orderBy: [{ closedAt: 'desc' }, { id: 'desc' }],
    });
    if (!row) return null;

    return { id: row.id, closedAt: row.closedAt, dueOn: row.dueOn ? fromDateColumn(row.dueOn) : null };
  }

  /**
   * Returns the subset of transfer IDs that have at least one open assignment with a closed-failed
   * transfer revocation task and no live revocation task for that assignment. One SQL statement.
   */
  async listTransferIdsWithFailedRevocation(transferIds: readonly string[], tx?: DbTx): Promise<Set<string>> {
    if (transferIds.length === 0) return new Set();
    const rows = await (tx ?? this.prisma).$queryRaw<{ transfer_id: string }[]>`
      SELECT DISTINCT r.reference_id::text AS transfer_id
        FROM provisioning_task_reasons r
        JOIN provisioning_tasks t ON t.id = r.task_id
        JOIN license_assignments a ON a.id = t.assignment_id
       WHERE r.source = 'TRANSFER'
         AND r.reference_id = ANY(${[...transferIds]}::uuid[])
         AND r.withdrawn_at IS NULL
         AND t.kind = 'REVOKE'
         AND t.status = 'CLOSED_FAILED'
         AND a.valid_until IS NULL
         AND a.failed_at IS NULL
         AND a.cancelled_at IS NULL
         AND NOT EXISTS (
           SELECT 1
             FROM provisioning_tasks live
            WHERE live.assignment_id = a.id
              AND live.kind = 'REVOKE'
              AND live.status NOT IN ('CLOSED_FAILED', 'CANCELLED')
         )`;

    return new Set(rows.map((row) => row.transfer_id));
  }

  /** Whether the assignment has a GRANT task still open (not COMPLETED, CANCELLED, or CLOSED_FAILED). */
  async hasPendingGrantTask(tx: DbTx, assignmentId: string): Promise<boolean> {
    const count = await tx.provisioningTask.count({
      where: {
        assignmentId,
        kind: 'GRANT',
        status: { notIn: ['COMPLETED', 'CANCELLED', 'CLOSED_FAILED'] },
      },
    });

    return count > 0;
  }

  /** Which of these assignments currently have a live REVOKE task with at least one active reason. */
  async liveRevocationAssignmentIds(tx: DbTx, assignmentIds: readonly string[]): Promise<Set<string>> {
    if (assignmentIds.length === 0) return new Set();
    const rows = await tx.provisioningTask.findMany({
      where: {
        assignmentId: { in: [...assignmentIds] },
        kind: 'REVOKE',
        status: { notIn: ['COMPLETED', 'CLOSED_FAILED', 'CANCELLED'] },
        reasons: { some: { withdrawnAt: null } },
      },
      select: { assignmentId: true },
    });

    return new Set(rows.map((row) => row.assignmentId));
  }
}
