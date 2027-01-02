import { Injectable } from '@nestjs/common';
import { fromDateColumn, toDateColumn, type BusinessDate } from '../../../core/business-date';
import type { Prisma } from '../../../generated/prisma/client';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type {
  StockIdleCandidate,
  StockIdleTaskOutcome,
  StockIdleTaskState,
  StockSubjectKind,
} from './stock-idle-task.types';

export interface StockIdleTaskRecord {
  id: string;
  organizationId: string;
  subjectKind: StockSubjectKind;
  subjectId: string;
  /** The first day of the month the idle cost is of. */
  month: BusinessDate;
  ratioPercent: string;
  assigneeEmployeeId: string;
  dueOn: BusinessDate;
  state: StockIdleTaskState;
  outcome: StockIdleTaskOutcome | null;
  note: string | null;
  doneByEmployeeId: string | null;
  doneAt: Date | null;
  createdAt: Date;
}

export interface NewStockIdleTask extends StockIdleCandidate {
  organizationId: string;
  month: BusinessDate;
  dueOn: BusinessDate;
  createdAt: Date;
}

const toRecord = (row: Prisma.StockIdleTaskGetPayload<object>): StockIdleTaskRecord => ({
  id: row.id,
  organizationId: row.organizationId,
  subjectKind: row.subjectKind as StockSubjectKind,
  subjectId: row.subjectId,
  month: fromDateColumn(row.month),
  ratioPercent: row.ratioPercent.toFixed(2),
  assigneeEmployeeId: row.assigneeEmployeeId,
  dueOn: fromDateColumn(row.dueOn),
  state: row.state as StockIdleTaskState,
  outcome: row.outcome as StockIdleTaskOutcome | null,
  note: row.note,
  doneByEmployeeId: row.doneByEmployeeId,
  doneAt: row.doneAt,
  createdAt: row.createdAt,
});

/** The one reader and writer of `stock_idle_tasks` (budget-lite H5). */
@Injectable()
export class StockIdleTaskRepo {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Writes a task unless the subject has an open one, or one of the month already. No conflict target: every unique index is absorbed, the
   * partial one included, so a race never aborts the shared transaction. The id of the task written, else null.
   */
  async insertIfNone(tx: DbTx, task: NewStockIdleTask): Promise<string | null> {
    const rows = await tx.$queryRaw<{ id: string }[]>`
      INSERT INTO stock_idle_tasks (id, organization_id, subject_kind, subject_id, month, ratio_percent, assignee_employee_id, due_on, state, created_at)
      SELECT gen_random_uuid(), ${task.organizationId}::uuid, ${task.subjectKind}, ${task.subjectId}::uuid, ${task.month}::date,
             ${task.ratioPercent}::numeric, ${task.assigneeEmployeeId}::uuid, ${task.dueOn}::date, 'OPEN', ${task.createdAt}::timestamptz
       WHERE NOT EXISTS (SELECT 1 FROM stock_idle_tasks
                          WHERE subject_kind = ${task.subjectKind} AND subject_id = ${task.subjectId}::uuid AND state = 'OPEN')
      ON CONFLICT DO NOTHING
      RETURNING id`;

    return rows[0]?.id ?? null;
  }

  /** The open tasks of the organization, in id order. */
  async openTasks(organizationId: string): Promise<StockIdleTaskRecord[]> {
    const rows = await this.prisma.stockIdleTask.findMany({
      where: { organizationId, state: 'OPEN' },
      orderBy: { id: 'asc' },
    });

    return rows.map(toRecord);
  }

  /** Changes the assignee only while the task is still open and assigned to the person read by the pass. */
  async reassign(tx: DbTx, id: string, fromEmployeeId: string, toEmployeeId: string): Promise<boolean> {
    const changed = await tx.stockIdleTask.updateMany({
      where: { id, state: 'OPEN', assigneeEmployeeId: fromEmployeeId },
      data: { assigneeEmployeeId: toEmployeeId },
    });

    return changed.count > 0;
  }

  /** The open tasks of the organization whose due day is before `today`. */
  async openPastDue(organizationId: string, today: BusinessDate): Promise<StockIdleTaskRecord[]> {
    const rows = await this.prisma.stockIdleTask.findMany({
      where: { organizationId, state: 'OPEN', dueOn: { lt: toDateColumn(today) } },
      orderBy: [{ dueOn: 'asc' }, { id: 'asc' }],
    });

    return rows.map(toRecord);
  }

  /** The task with this id, locked `FOR UPDATE` until the transaction ends; null when there is none. */
  async lockById(tx: DbTx, id: string): Promise<StockIdleTaskRecord | null> {
    await tx.$queryRaw`SELECT id FROM stock_idle_tasks WHERE id = ${id}::uuid FOR UPDATE`;
    const row = await tx.stockIdleTask.findUnique({ where: { id } });

    return row === null ? null : toRecord(row);
  }

  async markDone(
    tx: DbTx,
    id: string,
    done: { outcome: StockIdleTaskOutcome; note: string; doneByEmployeeId: string; doneAt: Date },
  ): Promise<StockIdleTaskRecord> {
    return toRecord(await tx.stockIdleTask.update({ where: { id }, data: { state: 'DONE', ...done } }));
  }

  /** One page of the tasks, open ones first, then by due day. */
  async page(filter: {
    organizationId: string;
    state?: StockIdleTaskState;
    month?: BusinessDate;
    assigneeEmployeeId?: string;
    skip: number;
    take: number;
  }): Promise<{ rows: StockIdleTaskRecord[]; total: number }> {
    const where: Prisma.StockIdleTaskWhereInput = {
      organizationId: filter.organizationId,
      ...(filter.state ? { state: filter.state } : {}),
      ...(filter.month ? { month: toDateColumn(filter.month) } : {}),
      ...(filter.assigneeEmployeeId ? { assigneeEmployeeId: filter.assigneeEmployeeId } : {}),
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.stockIdleTask.findMany({
        where,
        orderBy: [{ state: 'desc' }, { dueOn: 'asc' }, { id: 'asc' }],
        skip: filter.skip,
        take: filter.take,
      }),
      this.prisma.stockIdleTask.count({ where }),
    ]);

    return { rows: rows.map(toRecord), total };
  }

  /** The task of each of these subjects that is open, else the one of `month`, by subject id. */
  async currentOfSubjects(
    subjectIds: readonly string[],
    month: BusinessDate,
  ): Promise<Map<string, StockIdleTaskRecord>> {
    if (subjectIds.length === 0) return new Map();
    const rows = await this.prisma.stockIdleTask.findMany({
      where: { subjectId: { in: [...subjectIds] }, OR: [{ state: 'OPEN' }, { month: toDateColumn(month) }] },
      // 'DONE' sorts before 'OPEN': the open task of a subject is read last and so wins.
      orderBy: [{ state: 'asc' }],
    });

    return new Map(rows.map((row) => [row.subjectId, toRecord(row)]));
  }
}
