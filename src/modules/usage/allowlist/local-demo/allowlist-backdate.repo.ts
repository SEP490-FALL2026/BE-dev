import { Injectable } from '@nestjs/common';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { ToolMapping } from '../allowlist.policy';

@Injectable()
export class AllowlistBackdateRepo {
  insert(
    tx: DbTx,
    input: {
      organizationId: string;
      versionNumber: number;
      publishedAt: Date;
      publishedByAppUserId: string;
      reason: string;
      entries: readonly ToolMapping[];
    },
  ): Promise<{ id: string }> {
    return tx.collectorAllowlistVersion.create({
      data: {
        organizationId: input.organizationId,
        versionNumber: input.versionNumber,
        publishedAt: input.publishedAt,
        publishedByAppUserId: input.publishedByAppUserId,
        reason: input.reason,
        entries: {
          create: input.entries.map((entry) => ({
            kind: 'AI_TOOL',
            key: entry.tool,
            applicationId: entry.applicationId,
          })),
        },
      },
      select: { id: true },
    });
  }
}
