import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service';

@Injectable()
export class CarriedOverCommitmentRepo {
  constructor(private readonly prisma: PrismaService) {}

  async costCentersOf(requestIds: readonly string[], year: number): Promise<Map<string, string>> {
    if (requestIds.length === 0) return new Map();
    const rows = await this.prisma.budgetCommitment.findMany({
      where: { requestId: { in: [...new Set(requestIds)] }, year, origin: 'YEAR_START', state: 'HELD' },
      select: { requestId: true, costCenterId: true },
    });
    return new Map(rows.map(({ requestId, costCenterId }) => [requestId, costCenterId]));
  }
}
