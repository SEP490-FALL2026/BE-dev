import { Injectable } from '@nestjs/common';
import { toDateColumn, type BusinessDate } from '../../../core/business-date';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { NOT_PENDING_IN_PLACE } from '../seat-history/in-place-switch-pending.policy';

@Injectable()
export class OtherWorkspaceSeatsRepo {
  constructor(private readonly prisma: PrismaService) {}

  async subscriptionIdsOf(
    input: { employeeId: string; planId: string; subscriptionId: string; today: BusinessDate },
    tx?: DbTx,
  ): Promise<string[]> {
    const day = toDateColumn(input.today);
    const seats = await (tx ?? this.prisma).licenseAssignment.findMany({
      where: {
        employeeId: input.employeeId,
        planId: input.planId,
        subscriptionId: { not: input.subscriptionId },
        kind: 'PERSONAL',
        failedAt: null,
        cancelledAt: null,
        validFrom: { lte: day },
        OR: [{ validUntil: null }, { validUntil: { gt: day } }],
        ...NOT_PENDING_IN_PLACE,
      },
      distinct: ['subscriptionId'],
      select: { subscriptionId: true },
    });
    return seats.flatMap(({ subscriptionId }) => (subscriptionId === null ? [] : [subscriptionId]));
  }
}
