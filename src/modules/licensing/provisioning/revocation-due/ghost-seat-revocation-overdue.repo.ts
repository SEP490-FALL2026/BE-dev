import { Injectable } from '@nestjs/common';
import { fromDateColumn, toDateColumn, type BusinessDate } from '../../../../core/business-date';
import { PrismaService } from '../../../../infrastructure/database/prisma.service';

@Injectable()
export class GhostSeatRevocationOverdueRepo {
  constructor(private readonly prisma: PrismaService) {}

  async page(organizationId: string, today: BusinessDate, afterId: string | null, take: number) {
    const dueBeforeToday = { lt: toDateColumn(today) };
    const overdueGhostSeat = { source: 'GHOST_SEAT', withdrawnAt: null, dueOn: dueBeforeToday } as const;
    const tasks = await this.prisma.provisioningTask.findMany({
      where: {
        organizationId,
        kind: 'REVOKE',
        dueOn: dueBeforeToday,
        status: { notIn: ['COMPLETED', 'CLOSED_FAILED', 'CANCELLED'] },
        ...(afterId ? { id: { gt: afterId } } : {}),
        reasons: {
          none: { source: { in: ['DEPARTURE', 'ABRUPT_DEPARTURE'] }, withdrawnAt: null },
        },
      },
      select: {
        id: true,
        assignmentId: true,
        dueOn: true,
        claimedByAppUserId: true,
        assignment: { select: { employeeId: true, planId: true } },
        reasons: { where: overdueGhostSeat, take: 1, select: { id: true } },
      },
      orderBy: { id: 'asc' },
      take,
    });

    return tasks.map(({ reasons, dueOn, ...task }) => ({
      ...task,
      dueOn: dueOn ? fromDateColumn(dueOn) : null,
      hasOverdueGhostSeat: reasons.length > 0,
    }));
  }
}
