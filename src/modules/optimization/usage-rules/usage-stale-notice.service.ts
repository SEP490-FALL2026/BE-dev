import { Injectable } from '@nestjs/common';
import { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import { CatalogApi } from '../../catalog/public/catalog.api';
import { WorkspaceApi } from '../../catalog/public/workspace.api';
import { IdentityAccessApi } from '../../identity-access/public/identity-access.api';
import { NotificationsApi } from '../../notifications/public/notifications.api';
import { verdictOfSources } from './usage-gates.policy';
import type { UsageApplicationContext, UsageRunContext } from './usage-rules.types';
import { sourcesForWorkspace, vendorWithWindows } from './workspace/evidence-workspace.policy';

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
    private readonly workspaces: WorkspaceApi,
  ) {}

  async tellForApplication(run: UsageRunContext, app: UsageApplicationContext): Promise<void> {
    const { servingWorkspaceIds: ids, sources } = app.evidence;
    if (ids.length === 0) {
      if (app.verdict.kind === 'STALE') await this.tell(run, app.applicationId, app.verdict.staleSources);
      return;
    }
    const names = ids.length > 1 ? await this.workspaces.namesOf(ids) : new Map<string, string>();
    for (const id of ids) {
      const scoped = sourcesForWorkspace(sources, { workspaceId: id }, ids, run.today);
      const forNotice = scoped.map((source, index) =>
        source.kind === 'VENDOR' && source.windows.length === 0
          ? vendorWithWindows(
              source,
              sources[index].windows.filter((window) => window.workspaceId === null),
              run.today,
            )
          : source,
      );
      const verdict = verdictOfSources(forNotice);
      if (verdict.kind === 'STALE') {
        const name = names.get(id);
        await this.tell(run, app.applicationId, verdict.staleSources, name === undefined ? undefined : { id, name });
      }
    }
  }

  async tell(
    run: UsageRunContext,
    applicationId: string,
    stale: ReadonlyArray<{
      sourceId: string | null;
      name: string;
      coverage: { to: string } | null;
      ageDays: number | null;
    }>,
    workspace?: { id: string; name: string },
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
            ...(workspace ? { workspaceName: workspace.name } : {}),
          },
          eventKey: `USAGE_SOURCE_STALE:${source.sourceId ?? 'collector'}:${coverageTo}${workspace ? `:${workspace.id}` : ''}`,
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
