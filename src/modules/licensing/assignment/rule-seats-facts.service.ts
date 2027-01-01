import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { WorkspaceApi } from '../../catalog/public/workspace.api';
import type { RevocationTaskStanding, RuleSeat } from '../public/licensing-ghost-seat.types';
import { RuleSeatsRepo } from './rule-seats.repo';

/** The open seats and the standing of revocation tasks that the rules of wasted seats judge: reads only. */
@Injectable()
export class RuleSeatsFactsService {
  constructor(
    private readonly seats: RuleSeatsRepo,
    private readonly workspaces: WorkspaceApi,
  ) {}

  async listSeats(
    filter: { asOf: BusinessDate; applicationIds?: readonly string[]; employeeIds?: readonly string[] },
    tx?: DbTx,
  ): Promise<RuleSeat[]> {
    const seats = await this.seats.listOpen(filter, tx);
    const subscriptions = seats.flatMap((seat) =>
      seat.provisioningType === 'K2' && seat.subscriptionId !== null ? [seat.subscriptionId] : [],
    );
    const bySubscription = await this.workspaces.workspaceIdsOfSubscriptions([...new Set(subscriptions)], tx);
    return seats.map((seat) => ({
      ...seat,
      workspaceId:
        seat.provisioningType === 'K2' && seat.subscriptionId !== null
          ? (bySubscription.get(seat.subscriptionId) ?? null)
          : null,
    }));
  }

  taskStandings(taskIds: readonly string[], tx?: DbTx): Promise<Map<string, RevocationTaskStanding>> {
    return this.seats.taskStandings(taskIds, tx);
  }
}
