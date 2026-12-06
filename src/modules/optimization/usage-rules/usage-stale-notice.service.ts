import { Injectable } from '@nestjs/common';
import { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import { CatalogApi } from '../../catalog/public/catalog.api';
import { IdentityAccessApi } from '../../identity-access/public/identity-access.api';
import { NotificationsApi } from '../../notifications/public/notifications.api';
import type { UsageRunContext } from './usage-rules.types';

/**
 * Every vendor report of an application is past a week old: the usable IT Admin responsible for the application
 * (or the usable Super Admin when none can act, `QĐ-118f`/`QĐ-118g`) is told once for each source and coverage end day.
 */
@Injectable()
export class UsageStaleNoticeService {
  constructor(
    private readonly runner: TransactionRunner,
    private readonly identity: IdentityAccessApi,
    private readonly notifications: NotificationsApi,
    private readonly catalog: CatalogApi,
  ) {}

  async tell(
    run: UsageRunContext,
    applicationId: string,
    stale: ReadonlyArray<{
      sourceId: string | null;
      name: string;
      coverage: { to: string } | null;
      ageDays: number | null;
    }>,
  ): Promise<void> {
    const recipient = await this.recipientOf(applicationId);
    if (recipient === null) return;
    for (const source of stale) {
      if (!source.coverage) continue;
      const coverageTo = source.coverage.to;
      await this.runner.run(async (tx) => {
        await this.notifications.notifyInApp(tx, {
          organizationId: run.organizationId,
          recipientEmployeeId: recipient.employeeId,
          code: 'USAGE_SOURCE_STALE',
          subject: { type: 'APPLICATION', id: applicationId },
          params: {
            applicationId,
            source: source.name,
            coverageTo,
            freshnessDays: source.ageDays ?? 0,
            audience: recipient.audience,
          },
          eventKey: `USAGE_SOURCE_STALE:${source.sourceId ?? 'collector'}:${coverageTo}`,
        });
      });
    }
  }

  private async recipientOf(
    applicationId: string,
  ): Promise<{ employeeId: string; audience: 'IT_ADMIN' | 'SUPER_ADMIN' } | null> {
    const responsible = await this.catalog.getApplicationResponsibleItAdminId(applicationId);
    if (responsible !== null) {
      const usable = await this.identity.findUsableItAdminEmployeeIds([responsible]);
      if (usable.has(responsible)) return { employeeId: responsible, audience: 'IT_ADMIN' };
    }
    const superAdmin = await this.identity.findUsableSuperAdminEmployeeId();
    return superAdmin !== null ? { employeeId: superAdmin, audience: 'SUPER_ADMIN' } : null;
  }
}
