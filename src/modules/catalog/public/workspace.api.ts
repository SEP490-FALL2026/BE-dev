import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { WorkspaceRepo } from '../workspace/workspace.repo';
import { WorkspaceViewService } from '../workspace/workspace-view.service';

/**
 * Reads workspace links, names, working administrator counts and responsible employees for other modules.
 */
@Injectable()
export class WorkspaceApi {
  constructor(
    private readonly repo: WorkspaceRepo,
    private readonly views: WorkspaceViewService,
  ) {}

  /** The workspace id a subscription is held in; null when the subscription does not exist or has no workspace. */
  workspaceOfSubscription(subscriptionId: string, tx?: DbTx): Promise<string | null> {
    return this.repo.idOfSubscription(subscriptionId, tx);
  }

  workspaceIdsOfSubscriptions(ids: readonly string[], tx?: DbTx): Promise<Map<string, string | null>> {
    return this.repo.idsOfSubscriptions(ids, tx);
  }

  servingOfApplication(
    applicationId: string,
    today: BusinessDate,
    tx?: DbTx,
  ): Promise<Array<{ id: string; name: string }>> {
    return this.repo.servingOfApplication(applicationId, today, tx);
  }

  /** Display names of these workspaces, in one read. */
  namesOf(workspaceIds: readonly string[], tx?: DbTx): Promise<Map<string, string>> {
    return this.repo.namesOf(workspaceIds, tx);
  }

  /** How many administrators of the workspace work now as IT Admins; zero for a workspace that does not exist. */
  async workingAdminCount(workspaceId: string, tx?: DbTx): Promise<number> {
    const record = await this.repo.find(workspaceId, tx);

    return record ? this.views.workingAdminCount(record, tx) : 0;
  }

  /** The employee who answers for the workspace; null when nobody does or the workspace does not exist. */
  async responsibleOf(workspaceId: string, tx?: DbTx): Promise<string | null> {
    return (await this.repo.find(workspaceId, tx))?.responsibleItAdminEmployeeId ?? null;
  }
}
