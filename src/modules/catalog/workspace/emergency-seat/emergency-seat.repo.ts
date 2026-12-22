import { Injectable } from '@nestjs/common';
import { toDateColumn, type BusinessDate } from '../../../../core/business-date';
import { PrismaService } from '../../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';

type CountMode = { on: BusinessDate } | { notEndedOn: BusinessDate } | 'OPEN';

@Injectable()
export class EmergencySeatRepo {
  constructor(private readonly prisma: PrismaService) {}

  count(subscriptionIds: readonly string[], mode: CountMode, tx?: DbTx) {
    const seats = (tx ?? this.prisma).workspaceEmergencySeat;
    const scope =
      mode === 'OPEN'
        ? { validUntil: null }
        : 'on' in mode
          ? {
              validFrom: { lte: toDateColumn(mode.on) },
              OR: [{ validUntil: null }, { validUntil: { gt: toDateColumn(mode.on) } }],
            }
          : {
              OR: [
                { validUntil: null },
                {
                  AND: [
                    { validUntil: { gt: toDateColumn(mode.notEndedOn) } },
                    { validUntil: { gt: seats.fields.validFrom } },
                  ],
                },
              ],
            };
    return seats.groupBy({
      by: ['subscriptionId', 'planId'],
      where: { subscriptionId: { in: [...subscriptionIds] }, ...scope },
      _count: { _all: true },
    });
  }

  intervals(
    subscriptionIds: readonly string[] | 'ALL',
    from: BusinessDate,
    untilExclusive: BusinessDate | null,
    tx?: DbTx,
  ) {
    const seats = (tx ?? this.prisma).workspaceEmergencySeat;
    return seats.findMany({
      where: {
        ...(subscriptionIds === 'ALL' ? {} : { subscriptionId: { in: [...subscriptionIds] } }),
        ...(untilExclusive === null ? {} : { validFrom: { lt: toDateColumn(untilExclusive) } }),
        OR: [
          { validUntil: null },
          { AND: [{ validUntil: { gt: toDateColumn(from) } }, { validUntil: { gt: seats.fields.validFrom } }] },
        ],
      },
      select: {
        id: true,
        workspaceId: true,
        subscriptionLineId: true,
        subscriptionId: true,
        planId: true,
        validFrom: true,
        validUntil: true,
      },
    });
  }
}
