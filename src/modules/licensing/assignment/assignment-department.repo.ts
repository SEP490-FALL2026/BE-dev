import { Injectable } from '@nestjs/common';
import { toDateColumn, type BusinessDate } from '../../../core/business-date';
import { Prisma } from '../../../generated/prisma/client';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AssignmentRecord } from '../public/licensing.types';
import { toRecord } from './assignment-record.mapper';

/**
 * What is read of the assignments by department: a read that no write goes through (the writer of `license_assignments` is
 * `AssignmentRepo`). The tools a department uses.
 */
@Injectable()
export class AssignmentDepartmentRepo {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * One page of what a department uses on `day`, by start date then id, the total, and how many seats each plan holds, from
   * one snapshot, grouped by the department the seat was written for, not by the department of whoever holds it now: the seats written with the department, the service accounts it owns, and the personal seats of its members that carry no department. Only the page is read in full.
   */
  async toolsOfDepartment(
    input: { memberIds: readonly string[]; departmentId: string },
    day: BusinessDate,
    skip: number,
    take: number,
  ): Promise<{ items: AssignmentRecord[]; total: number; byPlan: { planId: string; count: number }[] }> {
    const date = toDateColumn(day);
    const where: Prisma.LicenseAssignmentWhereInput = {
      validFrom: { lte: date },
      AND: [
        { OR: [{ validUntil: null }, { validUntil: { gt: date } }] },
        {
          OR: [
            { owningDepartmentId: input.departmentId },
            {
              kind: 'PERSONAL',
              owningDepartmentId: null,
              employeeId: { in: [...input.memberIds] },
            },
          ],
        },
      ],
    };

    return this.prisma.$transaction(
      async (tx) => {
        const rows = await tx.licenseAssignment.findMany({
          where,
          orderBy: [{ validFrom: 'asc' }, { id: 'asc' }],
          skip,
          take,
        });
        const total = await tx.licenseAssignment.count({ where });
        const groups = await tx.licenseAssignment.groupBy({
          by: ['planId'],
          where,
          _count: { _all: true },
          orderBy: { planId: 'asc' },
        });

        return {
          items: rows.map(toRecord),
          total,
          byPlan: groups.map((group) => ({ planId: group.planId, count: group._count._all })),
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }

  async equivalentPlansOf(
    pairs: readonly { departmentId: string; planIds: readonly string[]; memberIds: readonly string[] }[],
    day: BusinessDate,
    tx?: DbTx,
  ): Promise<Map<string, Map<string, string[]>>> {
    if (pairs.length === 0) return new Map();
    const date = toDateColumn(day);
    const rows = await (tx ?? this.prisma).licenseAssignment.findMany({
      where: {
        validFrom: { lte: date },
        AND: [
          { OR: [{ validUntil: null }, { validUntil: { gt: date } }] },
          {
            OR: pairs.map((pair) => ({
              planId: { in: [...pair.planIds] },
              OR: [
                { owningDepartmentId: pair.departmentId },
                { owningDepartmentId: null, kind: 'PERSONAL', employeeId: { in: [...pair.memberIds] } },
              ],
            })),
          },
        ],
      },
      select: { id: true, planId: true, owningDepartmentId: true, employeeId: true },
      distinct: ['planId', 'owningDepartmentId', 'employeeId'],
      orderBy: { planId: 'asc' },
    });
    const departmentByMember = new Map(pairs.flatMap((pair) => pair.memberIds.map((id) => [id, pair.departmentId])));
    const holdersByDepartment = new Map<string, Map<string, Set<string>>>();
    for (const row of rows) {
      const departmentId =
        row.owningDepartmentId ?? (row.employeeId ? departmentByMember.get(row.employeeId) : undefined);
      if (departmentId === undefined) continue;
      const byPlan = holdersByDepartment.get(departmentId) ?? new Map<string, Set<string>>();
      const holders = byPlan.get(row.planId) ?? new Set<string>();
      holders.add(row.employeeId ?? `dept-seat:${row.id}`);
      byPlan.set(row.planId, holders);
      holdersByDepartment.set(departmentId, byPlan);
    }
    return new Map(
      [...holdersByDepartment].map(([departmentId, byPlan]) => [
        departmentId,
        new Map([...byPlan].map(([planId, holders]) => [planId, [...holders]])),
      ]),
    );
  }
}
