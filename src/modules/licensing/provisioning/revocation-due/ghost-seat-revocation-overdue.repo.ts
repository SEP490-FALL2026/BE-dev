import { Injectable } from '@nestjs/common';
import { fromDateColumn, toDateColumn, type BusinessDate } from '../../../../core/business-date';
import { PrismaService } from '../../../../infrastructure/database/prisma.service';

@Injectable()
export class GhostSeatRevocationOverdueRepo {
  constructor(private readonly prisma: PrismaService) {}

  async page(organizationId: string, today: BusinessDate, afterId: string | null, take: number) {
    const overdueReason = { source: 'GHOST_SEAT', withdrawnAt: null, dueOn: { lt: toDateColumn(today) } } as const;
    const tasks = await this.prisma.provisioningTask.findMany({
      where: {
        organizationId,
        kind: 'REVOKE',
        status: { notIn: ['COMPLETED', 'CLOSED_FAILED', 'CANCELLED'] },
        ...(afterId ? { id: { gt: afterId } } : {}),
        reasons: {
          some: overdueReason,
          none: { source: { in: ['DEPARTURE', 'ABRUPT_DEPARTURE'] }, withdrawnAt: null },
        },
      },
      select: {
        id: true,
        assignmentId: true,
        claimedByAppUserId: true,
        defaultResponsibleEmployeeId: true,
        assignment: { select: { employeeId: true, planId: true, owningDepartmentId: true } },
        reasons: { where: overdueReason, orderBy: { dueOn: 'asc' }, take: 1, select: { dueOn: true } },
      },
      orderBy: { id: 'asc' },
      take,
    });

    return tasks.map(({ reasons, ...task }) => ({
      ...task,
      dueOn: reasons[0]?.dueOn ? fromDateColumn(reasons[0].dueOn) : null,
    }));
  }
}
