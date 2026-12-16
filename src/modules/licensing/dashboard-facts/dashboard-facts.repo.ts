import { Injectable } from '@nestjs/common';
import { addDays, fromDateColumn, toDateColumn, type BusinessDate } from '../../../core/business-date';
import { Prisma } from '../../../generated/prisma/client';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { REMINDER_LEAD_DAYS } from '../expiry/expiry.policy';
import type { RightFacts } from '../my-software/my-software.policy';
import { OPEN_GRANT_TASK_STATUSES } from '../public/licensing-open-grants.types';
import type { ItAdminLicensingFacts, SeatsReturnedFacts } from '../public/licensing-dashboard.types';

/** What the report reads of one task of revocation, the day still an instant. */
export interface RevocationTaskRow {
  referenceId: string;
  status: 'QUEUED' | 'RETRY_SCHEDULED' | 'IN_PROGRESS' | 'FAILED' | 'COMPLETED';
  reasonDueOn: Date | null;
  completedAt: Date | null;
  responsibleEmployeeId: string | null;
}

/** A standalone revocation task (`source = TASK`) read from licensing before resolving business dates and fallback department. */
export interface RevocationTaskUnitRow {
  taskId: string;
  employeeId: string;
  owningDepartmentId: string | null;
  status: 'QUEUED' | 'RETRY_SCHEDULED' | 'IN_PROGRESS' | 'FAILED' | 'COMPLETED';
  dueOn: Date;
  createdAt: Date;
  completedAt: Date | null;
  responsibleEmployeeId: string | null;
}

/** A task that is not finished: to be done, being done, or failed and waiting for a decision. The same for a grant and a revocation. */
const OPEN_TASK = [...OPEN_GRANT_TASK_STATUSES];
/** A report that still waits for the IT Admin or its reporter: not resolved, closed or marked duplicate. */
const UNRESOLVED_SAAS_ISSUE = ['NEW', 'IN_PROGRESS', 'WAITING_REPORTER', 'WAITING_PROVIDER'] as const;

/**
 * The counts the overviews read of licensing, which no write goes through. Each method reads in one `RepeatableRead` snapshot with a
 * fixed number of statements, whatever the data. Only counts leave: no row, price, Cost Center, account identifier or key.
 */
@Injectable()
export class DashboardFactsRepo {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * The rights of a person held on the business day or starting later (as the default view of "my software"), the facts of those whose
   * expected end day is within the window of the reminder (judged by the caller with the rule of the list), and their open reports.
   */
  async employee(
    employeeId: string,
    today: BusinessDate,
  ): Promise<{ currentRights: number; nearEnd: RightFacts[]; openSaasIssues: number }> {
    const day = toDateColumn(today);
    const current: Prisma.LicenseAssignmentWhereInput = {
      employeeId,
      kind: 'PERSONAL',
      failedAt: null,
      cancelledAt: null,
      OR: [{ validUntil: null }, { validUntil: { gt: day } }],
    };

    return this.prisma.$transaction(
      async (tx) => {
        const currentRights = await tx.licenseAssignment.count({ where: current });
        const rows = await tx.licenseAssignment.findMany({
          where: {
            ...current,
            expectedEndDate: { gte: day, lte: toDateColumn(addDays(today, REMINDER_LEAD_DAYS)) },
          },
          select: {
            validFrom: true,
            validUntil: true,
            expectedEndDate: true,
            provisioningTasks: {
              where: {
                OR: [
                  { kind: 'GRANT', status: { in: OPEN_TASK } },
                  { kind: 'REVOKE', status: { in: OPEN_TASK } },
                  { kind: 'REVOKE', status: 'COMPLETED', accessState: 'UNTIL_PAID_END' },
                ],
              },
              select: { kind: true, status: true },
            },
            successors: {
              where: { kind: 'PERSONAL', failedAt: null, cancelledAt: null },
              select: { id: true },
              take: 1,
            },
          },
        });
        const openSaasIssues = await tx.saasIssue.count({
          where: { reporterEmployeeId: employeeId, state: { in: [...UNRESOLVED_SAAS_ISSUE] } },
        });

        return { currentRights, nearEnd: rows.map(toFacts), openSaasIssues };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }

  /** The work of an IT Admin as the queues name it "mine": the tasks they are in charge of by default, the reports given to them. */
  async itAdmin(employeeId: string): Promise<ItAdminLicensingFacts> {
    return this.prisma.$transaction(
      async (tx) => {
        const openGrantTasks = await tx.provisioningTask.count({
          where: { kind: 'GRANT', status: { in: OPEN_TASK }, defaultResponsibleEmployeeId: employeeId },
        });
        const openRevocationTasks = await tx.provisioningTask.count({
          where: { kind: 'REVOKE', status: { in: OPEN_TASK }, defaultResponsibleEmployeeId: employeeId },
        });
        const openSaasIssues = await tx.saasIssue.count({
          where: { assignedItAdminEmployeeId: employeeId, state: { in: [...UNRESOLVED_SAAS_ISSUE] } },
        });
        const keysInStore = await tx.licenseKey.count({ where: { status: 'IN_STORE', withdrawnAt: null } });

        return { openGrantTasks, openRevocationTasks, openSaasIssues, keysInStore };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }

  /**
   * The tasks of revocation that a departure or a transfer asked for (a reason of the task that is not withdrawn names it): the ones still to do, failed or
   * completed. A task cancelled or closed as failed is no work of the unit any more. One statement for each hundred references, whatever the number of tasks.
   */
  async revocationTasksOf(
    referenceKind: 'OFFBOARDING_CASE' | 'DEPARTMENT_TRANSFER',
    referenceIds: readonly string[],
  ): Promise<RevocationTaskRow[]> {
    const rows: RevocationTaskRow[] = [];
    for (let at = 0; at < referenceIds.length; at += REFERENCES_PER_READ) {
      const found = await this.prisma.provisioningTaskReason.findMany({
        where: {
          referenceKind,
          referenceId: { in: referenceIds.slice(at, at + REFERENCES_PER_READ) },
          withdrawnAt: null,
          task: { kind: 'REVOKE', status: { in: [...OPEN_TASK, 'COMPLETED'] } },
        },
        select: {
          referenceId: true,
          dueOn: true,
          task: { select: { status: true, completedAt: true, defaultResponsibleEmployeeId: true } },
        },
        orderBy: [{ referenceId: 'asc' }, { taskId: 'asc' }],
      });
      for (const row of found) {
        if (!row.referenceId) continue;
        rows.push({
          referenceId: row.referenceId,
          status: row.task.status as RevocationTaskRow['status'],
          reasonDueOn: row.dueOn,
          completedAt: row.task.completedAt,
          responsibleEmployeeId: row.task.defaultResponsibleEmployeeId,
        });
      }
    }

    return rows;
  }

  /**
   * Earliest `due_on` among non-withdrawn revocation reasons of each departure or transfer across all revocation tasks,
   * regardless of task status (including `CLOSED_FAILED` and `CANCELLED`, SPEC §3.8, D15-19).
   * One statement for each hundred references.
   */
  async revocationReasonDueOf(
    referenceKind: 'OFFBOARDING_CASE' | 'DEPARTMENT_TRANSFER',
    referenceIds: readonly string[],
  ): Promise<Map<string, Date>> {
    const earliest = new Map<string, Date>();
    for (let at = 0; at < referenceIds.length; at += REFERENCES_PER_READ) {
      const groups = await this.prisma.provisioningTaskReason.groupBy({
        by: ['referenceId'],
        where: {
          referenceKind,
          referenceId: { in: referenceIds.slice(at, at + REFERENCES_PER_READ) },
          withdrawnAt: null,
          dueOn: { not: null },
          task: { kind: 'REVOKE' },
        },
        _min: { dueOn: true },
        orderBy: { referenceId: 'asc' },
      });
      for (const group of groups) {
        if (group.referenceId && group._min.dueOn) {
          earliest.set(group.referenceId, group._min.dueOn);
        }
      }
    }

    return earliest;
  }

  /**
   * Standalone revocation tasks with a `due_on` and no active `DEPARTURE`, `ABRUPT_DEPARTURE`, or `TRANSFER` reason,
   * created in `[from, to)` (`source = TASK`, SPEC-0.5 §3.8).
   */
  async revocationTaskUnitsOf(input: { from: Date; to: Date }): Promise<RevocationTaskUnitRow[]> {
    const found = await this.prisma.provisioningTask.findMany({
      where: {
        kind: 'REVOKE',
        status: { in: [...OPEN_TASK, 'COMPLETED'] },
        dueOn: { not: null },
        createdAt: { gte: input.from, lt: input.to },
        reasons: { none: { withdrawnAt: null, source: { in: [...LEAVING_SOURCES] } } },
      },
      select: {
        id: true,
        status: true,
        dueOn: true,
        createdAt: true,
        completedAt: true,
        defaultResponsibleEmployeeId: true,
        assignment: { select: { employeeId: true, owningDepartmentId: true } },
      },
      orderBy: { id: 'asc' },
    });

    return found.flatMap((row) =>
      row.dueOn
        ? [
            {
              taskId: row.id,
              employeeId: row.assignment.employeeId,
              owningDepartmentId: row.assignment.owningDepartmentId,
              status: row.status as RevocationTaskUnitRow['status'],
              dueOn: row.dueOn,
              createdAt: row.createdAt,
              completedAt: row.completedAt,
              responsibleEmployeeId: row.defaultResponsibleEmployeeId,
            },
          ]
        : [],
    );
  }

  /**
   * The seats of the shared pools taken back for a departure or a transfer and handed out again in a stretch of time (`[from, to)`; the days of the
   * grants are the days `[fromDay, toDay)`): `K2` only, since a key (K4) is deactivated and a personal seat (K1) is bought for one person. With
   * `responsibleEmployeeId` only the tasks that IT Admin is in charge of by default (the queues call them "mine"); without it the whole company.
   */
  async seatsReturned(input: {
    from: Date;
    to: Date;
    fromDay: BusinessDate;
    toDay: BusinessDate;
    responsibleEmployeeId?: string | undefined;
  }): Promise<SeatsReturnedFacts> {
    const responsible = input.responsibleEmployeeId
      ? { defaultResponsibleEmployeeId: input.responsibleEmployeeId }
      : {};

    return this.prisma.$transaction(
      async (tx) => ({
        returned: await tx.provisioningTask.count({
          where: {
            ...responsible,
            kind: 'REVOKE',
            status: 'COMPLETED',
            completedAt: { gte: input.from, lt: input.to },
            reasons: { some: { source: { in: [...LEAVING_SOURCES] } } },
            assignment: { plan: { provisioningType: 'K2' } },
          },
        }),
        reused: await tx.poolGrantAvoidedCost.count({
          where: {
            provisioningType: 'K2',
            recordedOn: { gte: toDateColumn(input.fromDay), lt: toDateColumn(input.toDay) },
            ...(input.responsibleEmployeeId ? { provisioningTask: responsible } : {}),
          },
        }),
      }),
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }
}

/** How many departures or transfers one statement asks the tasks of. */
const REFERENCES_PER_READ = 100;

/** The reasons of a revocation that come from a departure or a transfer of the holder (`QĐ-110c`, `QĐ-110p`). */
const LEAVING_SOURCES = ['DEPARTURE', 'ABRUPT_DEPARTURE', 'TRANSFER'] as const;

function toFacts(row: {
  validFrom: Date;
  validUntil: Date | null;
  expectedEndDate: Date | null;
  provisioningTasks: { kind: 'GRANT' | 'REVOKE' | 'EXTEND'; status: string }[];
  successors: { id: string }[];
}): RightFacts {
  const tasks = row.provisioningTasks;

  return {
    effectiveFrom: fromDateColumn(row.validFrom),
    validUntil: row.validUntil ? fromDateColumn(row.validUntil) : null,
    expectedEndDate: row.expectedEndDate ? fromDateColumn(row.expectedEndDate) : null,
    grantOpen: tasks.some((task) => task.kind === 'GRANT'),
    revocationOpen: tasks.some((task) => task.kind === 'REVOKE' && task.status !== 'COMPLETED'),
    accessUntilPaidEnd: tasks.some((task) => task.kind === 'REVOKE' && task.status === 'COMPLETED'),
    continued: row.successors.length > 0,
  };
}
