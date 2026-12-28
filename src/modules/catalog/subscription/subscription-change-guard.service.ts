import { Injectable } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { SubscriptionPoolService, type PoolChange } from './pool/subscription-pool.service';

/** What a change of a subscription asks of the others: the organization it is written for, and the workspace and pool rules (`US-04-03` AC-5). */
@Injectable()
export class SubscriptionChangeGuard {
  constructor(
    private readonly organizationReads: OrganizationReadApi,
    private readonly poolRules: SubscriptionPoolService,
  ) {}

  async requireOrganizationId(): Promise<string> {
    const organization = await this.organizationReads.getOrganization();
    if (!organization) throw new Error('Subscriptions were used before installation');

    return organization.id;
  }

  /** The workspaces of a move, locked in id order: see `SubscriptionPoolService.lockWorkspaces`. */
  lockWorkspaces(...args: Parameters<SubscriptionPoolService['lockWorkspaces']>): Promise<void> {
    return this.poolRules.lockWorkspaces(...args);
  }

  /** The rules of the shared pool on the state a change leaves (`QĐ-103e`): see `SubscriptionPoolService.judgeChange`. */
  judgePool(tx: DbTx, change: PoolChange): Promise<void> {
    return this.poolRules.judgeChange(tx, change);
  }
}
