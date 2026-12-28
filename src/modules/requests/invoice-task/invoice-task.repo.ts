import { Injectable } from '@nestjs/common';
import { fromDateColumn, toDateColumn, type BusinessDate } from '../../../core/business-date';
import type { Prisma } from '../../../generated/prisma/client';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type {
  InvoiceTaskClosedReason,
  InvoiceTaskCounts,
  InvoiceTaskInsertInput,
  InvoiceTaskPageFilter,
  InvoiceTaskRow,
  InvoiceTaskState,
  InvoiceTaskSubjectKind,
  InvoiceTaskSubjectRef,
} from './invoice-task.types';

type DbClient = PrismaService | DbTx;

const toRow = (row: Prisma.InvoiceTaskGetPayload<object>): InvoiceTaskRow => ({
  id: row.id,
  organizationId: row.organizationId,
  subjectKind: row.subjectKind as InvoiceTaskSubjectKind,
  subjectId: row.subjectId,
  paymentDate: fromDateColumn(row.paymentDate),
  dueOn: fromDateColumn(row.dueOn),
  state: row.state as InvoiceTaskState,
  closedReason: row.closedReason as InvoiceTaskClosedReason | null,
  closedAt: row.closedAt,
  createdAt: row.createdAt,
});

function subjectWhere(subjects: readonly InvoiceTaskSubjectRef[]): Prisma.InvoiceTaskWhereInput {
  const byKind = new Map<InvoiceTaskSubjectKind, Set<string>>();
  for (const subject of subjects) {
    const ids = byKind.get(subject.kind) ?? new Set<string>();
    ids.add(subject.id);
    byKind.set(subject.kind, ids);
  }
  const branches: Prisma.InvoiceTaskWhereInput[] = [...byKind.entries()].map(([subjectKind, ids]) => ({
    subjectKind,
    subjectId: { in: [...ids] },
  }));
  if (branches.length === 0) return { OR: [] };

  return branches.length === 1 ? branches[0] : { OR: branches };
}

@Injectable()
export class InvoiceTaskRepo {
  constructor(private readonly prisma: PrismaService) {}

  private db(tx?: DbTx): DbClient {
    return tx ?? this.prisma;
  }

  /** Inserts an OPEN task unless one already exists for `(subjectKind, subjectId, paymentDate)`. */
  async insertIfNone(tx: DbTx, input: InvoiceTaskInsertInput): Promise<string | null> {
    const rows = await tx.$queryRaw<{ id: string }[]>`
      INSERT INTO invoice_tasks (
        id, organization_id, subject_kind, subject_id, payment_date, due_on, state, created_at, updated_at
      )
      VALUES (
        gen_random_uuid(),
        ${input.organizationId}::uuid,
        ${input.subjectKind},
        ${input.subjectId}::uuid,
        ${input.paymentDate}::date,
        ${input.dueOn}::date,
        'OPEN',
        ${input.createdAt}::timestamptz,
        ${input.createdAt}::timestamptz
      )
      ON CONFLICT (subject_kind, subject_id, payment_date) DO NOTHING
      RETURNING id`;

    return rows[0]?.id ?? null;
  }

  /** Closes the task only if currently OPEN. */
  async markDone(tx: DbTx, id: string, reason: InvoiceTaskClosedReason, at: Date): Promise<boolean> {
    const result = await tx.invoiceTask.updateMany({
      where: { id, state: 'OPEN' },
      data: { state: 'DONE', closedReason: reason, closedAt: at, updatedAt: at },
    });

    return result.count > 0;
  }

  /** Reopens the task if DONE with the expected prior `closedReason` (INVOICED, or ENDED for K4 lots). */
  async reopen(tx: DbTx, id: string, closedReason: InvoiceTaskClosedReason = 'INVOICED'): Promise<boolean> {
    const result = await tx.invoiceTask.updateMany({
      where: { id, state: 'DONE', closedReason },
      data: { state: 'OPEN', closedReason: null, closedAt: null, updatedAt: new Date() },
    });

    return result.count > 0;
  }

  async listOfSubjects(subjects: readonly InvoiceTaskSubjectRef[], tx?: DbTx): Promise<InvoiceTaskRow[]> {
    if (subjects.length === 0) return [];
    const rows = await this.db(tx).invoiceTask.findMany({
      where: subjectWhere(subjects),
      orderBy: [{ paymentDate: 'asc' }, { id: 'asc' }],
    });

    return rows.map(toRow);
  }

  /** All OPEN tasks, DONE INVOICED tasks since `since`, and (when given) DONE ENDED lot tasks since `lotEndedSince`. */
  async listToReconcile(since: BusinessDate, lotEndedSince?: BusinessDate, tx?: DbTx): Promise<InvoiceTaskRow[]> {
    const rows = await this.db(tx).invoiceTask.findMany({
      where: {
        OR: [
          { state: 'OPEN' },
          { state: 'DONE', closedReason: 'INVOICED', paymentDate: { gte: toDateColumn(since) } },
          ...(lotEndedSince
            ? [
                {
                  subjectKind: 'LICENSE_LOT',
                  state: 'DONE' as const,
                  closedReason: 'ENDED' as const,
                  paymentDate: { gte: toDateColumn(lotEndedSince) },
                },
              ]
            : []),
        ],
      },
      orderBy: [{ dueOn: 'asc' }, { id: 'asc' }],
    });

    return rows.map(toRow);
  }

  async find(id: string, tx?: DbTx): Promise<InvoiceTaskRow | null> {
    const row = await this.db(tx).invoiceTask.findUnique({ where: { id } });
    return row === null ? null : toRow(row);
  }

  /** Department id for each given AccessRequest id (within the requests context). */
  async requestDepartments(requestIds: readonly string[], tx?: DbTx): Promise<Map<string, string>> {
    if (requestIds.length === 0) return new Map();
    const rows = await this.db(tx).accessRequest.findMany({
      where: { id: { in: [...requestIds] } },
      select: { id: true, departmentId: true },
    });

    return new Map(rows.map((r) => [r.id, r.departmentId]));
  }

  /** Plan id (nullable) for each given AccessRequest id (F-13). */
  async requestPlanIds(requestIds: readonly string[], tx?: DbTx): Promise<Map<string, string | null>> {
    if (requestIds.length === 0) return new Map();
    const rows = await this.db(tx).accessRequest.findMany({
      where: { id: { in: [...requestIds] } },
      select: { id: true, planId: true },
    });

    return new Map(rows.map((r) => [r.id, r.planId]));
  }

  /** Non-draft AccessRequest ids matching the given department ids. */
  async requestIdsOfDepartments(departmentIds: readonly string[], tx?: DbTx): Promise<string[]> {
    if (departmentIds.length === 0) return [];
    const rows = await this.db(tx).accessRequest.findMany({
      where: { departmentId: { in: [...departmentIds] }, state: { not: 'DRAFT' } },
      select: { id: true },
    });

    return rows.map((r) => r.id);
  }

  /** Distinct LICENSE_LOT subject ids currently referenced by invoice tasks. */
  async distinctLotSubjectIds(tx?: DbTx): Promise<string[]> {
    const rows = await this.db(tx).invoiceTask.findMany({
      where: { subjectKind: 'LICENSE_LOT' },
      select: { subjectId: true },
      distinct: ['subjectId'],
    });

    return rows.map((r) => r.subjectId);
  }

  async countsForSubjects(
    subjects: readonly InvoiceTaskSubjectRef[] | null,
    today: BusinessDate,
    tx?: DbTx,
  ): Promise<InvoiceTaskCounts> {
    if (subjects !== null && subjects.length === 0) return { open: 0, overdue: 0 };
    const db = this.db(tx);
    const scope = subjects === null ? {} : subjectWhere(subjects);
    const open = await db.invoiceTask.count({ where: { ...scope, state: 'OPEN' } });
    const overdue = await db.invoiceTask.count({
      where: { ...scope, state: 'OPEN', dueOn: { lt: toDateColumn(today) } },
    });

    return { open, overdue };
  }

  async page(
    filter: InvoiceTaskPageFilter,
    page: number,
    pageSize: number,
  ): Promise<{ rows: InvoiceTaskRow[]; total: number }> {
    if (filter.subjects !== null && filter.subjects.length === 0) return { rows: [], total: 0 };
    const andClauses: Prisma.InvoiceTaskWhereInput[] = [];
    if (filter.subjects !== null) andClauses.push(subjectWhere(filter.subjects));
    if (filter.state !== undefined) andClauses.push({ state: filter.state });
    if (filter.source !== undefined) andClauses.push({ subjectKind: filter.source });
    if (filter.overdue === true && filter.overdueOn !== undefined) {
      andClauses.push({ state: 'OPEN', dueOn: { lt: toDateColumn(filter.overdueOn) } });
    } else if (filter.overdue === false && filter.overdueOn !== undefined) {
      andClauses.push({
        OR: [{ state: { not: 'OPEN' } }, { dueOn: { gte: toDateColumn(filter.overdueOn) } }],
      });
    }
    const where: Prisma.InvoiceTaskWhereInput = andClauses.length > 0 ? { AND: andClauses } : {};
    const skip = (page - 1) * pageSize;

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.invoiceTask.findMany({
        where,
        // 'OPEN' > 'DONE' alphabetically, so descending puts OPEN tasks first.
        orderBy: [{ state: 'desc' }, { dueOn: 'asc' }, { id: 'asc' }],
        skip,
        take: pageSize,
      }),
      this.prisma.invoiceTask.count({ where }),
    ]);

    return { rows: rows.map(toRow), total };
  }
}
