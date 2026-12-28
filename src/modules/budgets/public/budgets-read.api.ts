import { Injectable } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { BudgetFactsRepo } from '../budget/budget-facts.repo';
import {
  RunningUncommittedFactsService,
  type RunningUncommittedOptions,
} from '../running-uncommitted/running-uncommitted-facts.service';
import type { VersionAwaitingBrief, YearBudgetFacts } from './budgets.types';

/** Read-only budget figures for the shared three-outcome check; never grants or releases a commitment. */
@Injectable()
export class BudgetsReadApi {
  constructor(
    private readonly facts: BudgetFactsRepo,
    private readonly runningUncommitted: RunningUncommittedFactsService,
  ) {}

  /** The last month with a positive priced share per request. Missing commitments are absent from the map. */
  pricedMonthsOf(requestIds: readonly string[], year: number, tx?: DbTx): Promise<Map<string, number | null>> {
    return this.facts.pricedMonthsOf(requestIds, year, tx);
  }

  async yearFacts(costCenterId: string, years: readonly number[], tx?: DbTx): Promise<Map<number, YearBudgetFacts>> {
    const facts = await this.facts.yearFacts(costCenterId, years, tx);
    if (facts.size === 0) return facts;
    const running = await this.runningUncommitted.ofCostCenterYears(costCenterId, [...facts.keys()], tx);
    for (const [year, entry] of facts) {
      facts.set(year, { ...entry, runningUncommittedMinor: running.get(year) ?? 0n });
    }

    return facts;
  }

  /**
   * The approved budget (base and reserve) of a year in each of the Cost Centers, in one statement: a Cost Center with none is absent.
   * For what the spending approver reads of the year after, whatever the number of Cost Centers.
   */
  approvedBudgetsOfYear(costCenterIds: readonly string[], year: number, tx?: DbTx) {
    return this.facts.approvedOfCostCenters(costCenterIds, year, tx);
  }

  async balancesOfYear(costCenterIds: readonly string[], year: number, tx?: DbTx) {
    const balances = await this.facts.balancesOfYear(costCenterIds, year, tx);
    const running = await this.runningUncommittedOfYear(costCenterIds, year, undefined, tx);
    return new Map(
      [...balances].map(([id, balance]) => [id, { ...balance, runningUncommittedMinor: running.get(id) ?? 0n }]),
    );
  }

  /** Annual ceiling and shared-pool reserve of the budget cycle of `year`; null when no cycle exists (`SPEC §4.2.5`). */
  cycleCeilingOf(
    year: number,
    tx?: DbTx,
  ): Promise<{ annualCeilingMinor: bigint; sharedPoolReserveMinor: bigint } | null> {
    return this.facts.cycleCeilingOf(year, tx);
  }

  /** Running uncommitted minor of `year` per Cost Center id for `costCenterIds`. */
  async runningUncommittedOfYear(
    costCenterIds: readonly string[],
    year: number,
    options?: RunningUncommittedOptions,
    tx?: DbTx,
  ): Promise<Map<string, bigint>> {
    const result = new Map<string, bigint>();
    if (costCenterIds.length === 0) return result;
    const byCostCenter = await this.runningUncommitted.ofYear(year, undefined, tx, options);
    for (const costCenterId of new Set(costCenterIds)) {
      const amount = byCostCenter.get(costCenterId) ?? 0n;
      if (amount > 0n) result.set(costCenterId, amount);
    }

    return result;
  }

  /** Budget versions in `SENT` state awaiting Spending Approver decision. */
  versionsAwaitingDecision(limit: number): Promise<{ waiting: number; first: VersionAwaitingBrief[] }> {
    return this.facts.versionsAwaitingDecision(limit);
  }
}
