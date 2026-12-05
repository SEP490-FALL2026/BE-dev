import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';

/** Reads whether vendor imports or collector days have supplied any usage. */
@Injectable()
export class UsageSetupRepo {
  constructor(private readonly prisma: PrismaService) {}

  async hasUsage(tx?: DbTx): Promise<boolean> {
    const client = tx ?? this.prisma;
    const completedImport = await client.usageImport.findFirst({
      where: { status: 'COMPLETED' },
      select: { id: true },
    });
    const collectorDay = await client.aiUsageDay.findFirst({ select: { id: true } });

    return completedImport !== null || collectorDay !== null;
  }
}
