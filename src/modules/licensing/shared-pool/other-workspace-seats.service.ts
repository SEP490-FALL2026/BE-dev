import { Injectable } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { WorkspaceApi } from '../../catalog/public/workspace.api';
import { OtherWorkspaceSeatsRepo } from './other-workspace-seats.repo';

export interface OtherWorkspaceSeat {
  id: string;
  name: string;
}

@Injectable()
export class OtherWorkspaceSeatsService {
  constructor(
    private readonly seats: OtherWorkspaceSeatsRepo,
    private readonly workspaces: WorkspaceApi,
  ) {}

  async otherWorkspacesOf(
    input: Parameters<OtherWorkspaceSeatsRepo['subscriptionIdsOf']>[0],
    tx?: DbTx,
  ): Promise<OtherWorkspaceSeat[]> {
    const subscriptions = await this.seats.subscriptionIdsOf(input, tx);
    if (subscriptions.length === 0) return [];
    const workspaceOf = await this.workspaces.workspaceIdsOfSubscriptions([input.subscriptionId, ...subscriptions], tx);
    const current = workspaceOf.get(input.subscriptionId);
    const others = new Set(
      subscriptions
        .map((id) => workspaceOf.get(id))
        .filter((id): id is string => typeof id === 'string' && id !== current),
    );
    const names = await this.workspaces.namesOf([...others], tx);
    return [...names]
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  }
}
