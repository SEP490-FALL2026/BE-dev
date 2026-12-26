import { Injectable } from '@nestjs/common';
import { fromDateColumn, toDateColumn, type BusinessDate } from '../../../../core/business-date';
import type { Prisma } from '../../../../generated/prisma/client';
import { PrismaService } from '../../../../infrastructure/database/prisma.service';

export type OverdueRevocationTask = Awaited<ReturnType<GhostSeatRevocationOverdueRepo['page']>>[number];

@Injectable()
export class GhostSeatRevocationOverdueRepo {
  constructor(private readonly prisma: PrismaService) {}

  async page(organizationId: string, today: BusinessDate, afterId: string | null, take: number) {
    const dueBeforeToday = { lt: toDateColumn(today) };
    const overdueGhostSeat = { source: 'GHOST_SEAT', withdrawnAt: null, dueOn: dueBeforeToday } as const;
    const departure: Prisma.ProvisioningTaskReasonWhereInput = {
      source: { in: ['DEPARTURE', 'ABRUPT_DEPARTURE'] },
      withdrawnAt: null,
    };
    const ghostSeatDeparture = { ...departure, referenceKind: 'GHOST_SEAT_RECOMMENDATION' };
    const tasks = await this.prisma.provisioningTask.findMany({
      where: {
        organizationId,
        kind: 'REVOKE',
        dueOn: dueBeforeToday,
        status: { notIn: ['COMPLETED', 'CLOSED_FAILED', 'CANCELLED'] },
        ...(afterId ? { id: { gt: afterId } } : {}),
        reasons: {
          none: {
            ...departure,
            OR: [{ referenceKind: null }, { referenceKind: { not: ghostSeatDeparture.referenceKind } }],
          },
        },
      },
      select: {
        id: true,
        assignmentId: true,
        dueOn: true,
        claimedByAppUserId: true,
        assignment: { select: { employeeId: true, planId: true } },
        reasons: {
          where: { OR: [overdueGhostSeat, ghostSeatDeparture] },
          select: { source: true },
        },
      },
      orderBy: { id: 'asc' },
      take,
    });

    return tasks.map(({ reasons, dueOn, ...task }) => ({
      ...task,
      dueOn: dueOn ? fromDateColumn(dueOn) : null,
      hasOverdueGhostSeat: reasons.some(({ source }) => source === 'GHOST_SEAT'),
      hasGhostSeatDeparture: reasons.some(({ source }) => source !== 'GHOST_SEAT'),
    }));
  }
}
