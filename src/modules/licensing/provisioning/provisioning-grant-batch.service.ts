import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { GrantBatchItem, GrantBatchTask } from './provisioning-task.types';
import {
  GrantBatchTasksService,
  type ClaimedGrantBatch,
  type PlannedGrantBatch,
} from './tasks/grant-batch-tasks.service';

/**
 * Capability-level entry point for batch grant task opening (`SPEC M2`), shielding `provisioning/tasks/`
 * behind the capability boundary (`group-is-private`).
 */
@Injectable()
export class ProvisioningGrantBatchService {
  constructor(private readonly tasks: GrantBatchTasksService) {}

  authorize(
    tx: DbTx | undefined,
    actor: AuthenticatedPrincipal,
    items: readonly GrantBatchItem[],
    now: Date,
  ): Promise<ReadonlyMap<string, boolean>> {
    return this.tasks.authorize(tx, actor, items, now);
  }

  plan(
    actor: AuthenticatedPrincipal,
    items: readonly GrantBatchItem[],
    line: { planId: string; subscriptionId: string },
    today: BusinessDate,
  ): Promise<{ planned: PlannedGrantBatch; refused: GrantBatchItem[] }> {
    return this.tasks.plan(actor, items, line, today);
  }

  lockPeople(tx: DbTx, batch: PlannedGrantBatch): Promise<void> {
    return this.tasks.lockPeople(tx, batch);
  }

  claimRequests(
    tx: DbTx,
    batch: PlannedGrantBatch,
  ): Promise<{ claimed: ClaimedGrantBatch; refused: GrantBatchItem[] }> {
    return this.tasks.claimRequests(tx, batch);
  }

  lockPeriods(tx: DbTx, subscriptionId: string): Promise<void> {
    return this.tasks.lockPeriods(tx, subscriptionId);
  }

  openTasks(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    claimed: ClaimedGrantBatch,
    options: { reason: string | null; substitutes: ReadonlyMap<string, boolean> },
  ): Promise<GrantBatchTask[]> {
    return this.tasks.openTasks(tx, actor, claimed, options);
  }
}
