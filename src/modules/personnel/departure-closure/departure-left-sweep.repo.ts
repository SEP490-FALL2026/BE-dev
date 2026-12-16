import { Injectable } from '@nestjs/common';
import { toDateColumn, type BusinessDate } from '../../../core/business-date';
import { PrismaService } from '../../../infrastructure/database/prisma.service';

@Injectable()
export class DepartureLeftSweepRepo {
  constructor(private readonly prisma: PrismaService) {}

  page(today: BusinessDate, afterId: string | null, take: number): Promise<{ id: string; employeeId: string }[]> {
    return this.prisma.offboardingCase.findMany({
      where: {
        state: 'HANDING_OVER',
        cancelledAt: null,
        closedAt: null,
        lastWorkingDay: { lt: toDateColumn(today) },
        ...(afterId ? { id: { gt: afterId } } : {}),
      },
      select: { id: true, employeeId: true },
      orderBy: { id: 'asc' },
      take,
    });
  }
}
