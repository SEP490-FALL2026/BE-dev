import { Injectable } from '@nestjs/common';
import { fromDateColumn, type BusinessDate } from '../../../core/business-date';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { FindingRecord } from './identity.types';

/** The one writer of `usage_no_assignment_findings`: activity of a person who holds no seat of the application (`FR-4.8`, Q-84). */
@Injectable()
export class NoAssignmentFindingRepo {
  constructor(private readonly prisma: PrismaService) {}

  /** Opens the finding of the person, or widens the one open to the days now seen; true when it was opened. */
  async openOrWiden(
    tx: DbTx,
    input: {
      organizationId: string;
      applicationId: string;
      employeeId: string;
      firstActivityDate: BusinessDate;
      lastActivityDate: BusinessDate;
      importId: string;
    } & ({ kind: 'ACTIVITY' } | { kind: 'MEMBER'; memberOn: BusinessDate }),
  ): Promise<boolean> {
    const memberOn = input.kind === 'MEMBER' ? input.memberOn : null;
    const rows = await tx.$queryRaw<{ inserted: boolean }[]>`
      INSERT INTO usage_no_assignment_findings (organization_id, application_id, employee_id, first_activity_date, last_activity_date,
        last_import_id, status, member_on, activity_seen)
      VALUES (${input.organizationId}::uuid, ${input.applicationId}::uuid, ${input.employeeId}::uuid,
        ${memberOn ?? input.firstActivityDate}::date, ${memberOn ?? input.lastActivityDate}::date, ${input.importId}::uuid, 'OPEN',
        ${memberOn}::date, ${input.kind === 'ACTIVITY'}::boolean)
      ON CONFLICT (organization_id, application_id, employee_id) WHERE status = 'OPEN'
      DO UPDATE SET first_activity_date = CASE
          WHEN NOT EXCLUDED.activity_seen AND usage_no_assignment_findings.activity_seen THEN usage_no_assignment_findings.first_activity_date
          WHEN NOT EXCLUDED.activity_seen THEN GREATEST(usage_no_assignment_findings.member_on, EXCLUDED.member_on)
          WHEN NOT usage_no_assignment_findings.activity_seen THEN EXCLUDED.first_activity_date
          ELSE LEAST(usage_no_assignment_findings.first_activity_date, EXCLUDED.first_activity_date) END,
        last_activity_date = CASE
          WHEN NOT EXCLUDED.activity_seen AND usage_no_assignment_findings.activity_seen THEN usage_no_assignment_findings.last_activity_date
          WHEN NOT EXCLUDED.activity_seen THEN GREATEST(usage_no_assignment_findings.member_on, EXCLUDED.member_on)
          WHEN NOT usage_no_assignment_findings.activity_seen THEN EXCLUDED.last_activity_date
          ELSE GREATEST(usage_no_assignment_findings.last_activity_date, EXCLUDED.last_activity_date) END,
        member_on = GREATEST(usage_no_assignment_findings.member_on, EXCLUDED.member_on),
        activity_seen = usage_no_assignment_findings.activity_seen OR EXCLUDED.activity_seen,
        last_import_id = EXCLUDED.last_import_id
      RETURNING (xmax = 0) AS inserted`;

    return rows[0]?.inserted ?? false;
  }

  /** Closes the open findings of these people: a seat covers the days now. Returns how many were closed. */
  async closeCovered(
    tx: DbTx,
    input: { applicationId: string; employeeIds: readonly string[]; at: Date; reason: string },
  ): Promise<number> {
    if (input.employeeIds.length === 0) return 0;
    const result = await tx.usageNoAssignmentFinding.updateMany({
      where: { applicationId: input.applicationId, employeeId: { in: [...input.employeeIds] }, status: 'OPEN' },
      data: { status: 'CLOSED', closedAt: input.at, closedReason: input.reason },
    });

    return result.count;
  }

  /** The days, first and last, of the open finding of each of these people, by employee id. */
  async openRangesOf(
    applicationId: string,
    employeeIds: readonly string[],
    tx?: DbTx,
  ): Promise<Map<string, { first: BusinessDate; last: BusinessDate }>> {
    if (employeeIds.length === 0) return new Map();
    const rows = await (tx ?? this.prisma).usageNoAssignmentFinding.findMany({
      where: { applicationId, employeeId: { in: [...employeeIds] }, status: 'OPEN' },
      select: { employeeId: true, firstActivityDate: true, lastActivityDate: true },
    });

    return new Map(
      rows.map((row) => [
        row.employeeId,
        { first: fromDateColumn(row.firstActivityDate), last: fromDateColumn(row.lastActivityDate) },
      ]),
    );
  }

  /** The people of these who have an open finding. */
  async employeesWithOpen(applicationId: string, employeeIds: readonly string[], tx?: DbTx): Promise<Set<string>> {
    if (employeeIds.length === 0) return new Set();
    const rows = await (tx ?? this.prisma).usageNoAssignmentFinding.findMany({
      where: { applicationId, employeeId: { in: [...employeeIds] }, status: 'OPEN' },
      select: { employeeId: true },
    });

    return new Set(rows.map((row) => row.employeeId));
  }

  async page(filter: {
    applicationId?: string;
    /** Only the findings of these people (the ones the reader may read). */
    employeeIds: readonly string[];
    status: 'OPEN' | 'CLOSED';
    skip: number;
    take: number;
  }): Promise<{ items: FindingRecord[]; total: number }> {
    const where = {
      status: filter.status,
      employeeId: { in: [...filter.employeeIds] },
      ...(filter.applicationId ? { applicationId: filter.applicationId } : {}),
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.usageNoAssignmentFinding.findMany({
        where,
        orderBy: [{ lastActivityDate: 'desc' }, { id: 'asc' }],
        skip: filter.skip,
        take: filter.take,
      }),
      this.prisma.usageNoAssignmentFinding.count({ where }),
    ]);

    return {
      items: rows.map((row) => ({
        ...row,
        firstActivityDate: fromDateColumn(row.firstActivityDate),
        lastActivityDate: fromDateColumn(row.lastActivityDate),
      })),
      total,
    };
  }

  /** How many findings are open: the figure of the IT Admin dashboard (Q-84). */
  countOpen(tx?: DbTx): Promise<number> {
    return (tx ?? this.prisma).usageNoAssignmentFinding.count({ where: { status: 'OPEN' } });
  }
}
