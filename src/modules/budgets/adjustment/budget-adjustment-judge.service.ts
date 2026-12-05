import { SharedPoolLineFactsService } from '../shared-pool-line/shared-pool-line-facts.service';
import { effectiveReserveOf } from '../budget/budget.policy';
import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { BudgetFactsRepo } from '../budget/budget-facts.repo';
import { BudgetFactsService } from '../budget/budget-facts.service';
import { ProposalRepo } from '../budget/proposal.repo';
import { VersionRepo } from '../budget/version.repo';
import type { CycleRecord } from '../cycle/cycle.repo';
import { BudgetReviewFiguresService } from '../review/budget-review-figures.service';
import {
  BudgetAdjustmentBelowForecastError,
  BudgetAdjustmentBudgetInPreparationError,
  BudgetAdjustmentNoBudgetError,
  BudgetAdjustmentOverBaseError,
  BudgetAdjustmentOverRemainingError,
  BudgetAdjustmentOverPoolRemainingError,
  BudgetAdjustmentOverUnallocatedError,
  BudgetAdjustmentShapeError,
  BudgetAdjustmentVersionInFlightError,
} from './budget-adjustment.errors';
import { judgeAdjustment, shapeRefusalOf, unallocatedOf } from './budget-adjustment.policy';
import type { AdjustmentShape, CostCenterPosition } from './budget-adjustment.types';

/**
 * Whether an adjustment may be made on the figures of now, asked when Finance asks for the code of a transfer and again when it makes it, so that what was true when the code
 * was sent is not taken for granted (`QĐ-111ag`, budget-review-v2 R3). The figures are read in the transaction of the caller, which holds the lock of the cycle and of the
 * year of each Cost Center the adjustment names; the rules are the pure ones of `budget-adjustment.policy.ts`, and the forecast of the end of the year is the one of the
 * review (`RV-1`).
 */
@Injectable()
export class BudgetAdjustmentJudgeService {
  constructor(
    private readonly budgets: BudgetFactsRepo,
    private readonly facts: BudgetFactsService,
    private readonly figures: BudgetReviewFiguresService,
    private readonly versions: VersionRepo,
    private readonly proposals: ProposalRepo,
    private readonly poolFacts: SharedPoolLineFactsService,
  ) {}

  /** What of the annual ceiling is not allocated now. */
  async unallocatedOf(tx: DbTx, cycle: CycleRecord): Promise<bigint> {
    return unallocatedOf({
      annualCeilingMinor: cycle.annualCeilingMinor,
      sharedPoolReserveMinor: effectiveReserveOf(
        cycle.sharedPoolReserveMinor,
        await this.budgets.sharedPoolDeltaOfYear(cycle.organizationId, cycle.year, tx),
      ),
      allocatedMinor: await this.budgets.allocatedOfYear(cycle.organizationId, cycle.year, tx),
    });
  }

  /**
   * Throws BudgetAdjustmentShapeError, FinanceSetupIncompleteError (the Cost Center that receives was retired), BudgetAdjustmentVersionInFlightError,
   * BudgetAdjustmentBudgetInPreparationError, BudgetAdjustmentOverUnallocatedError, BudgetAdjustmentOverBaseError, BudgetAdjustmentBelowForecastError,
   * BudgetAdjustmentNoBudgetError.
   */
  async require(tx: DbTx, cycle: CycleRecord, shape: AdjustmentShape, today: BusinessDate): Promise<void> {
    const refusal = shapeRefusalOf(shape);
    if (refusal !== null) throw new BudgetAdjustmentShapeError(refusal);
    await this.requireReceiverReady(tx, cycle.year, shape.toCostCenterId);
    const verdict = judgeAdjustment({
      shape,
      unallocatedMinor: await this.unallocatedOf(tx, cycle),
      from: await this.positionOf(tx, cycle.year, shape.fromCostCenterId, today),
      pool: shape.kind === 'FROM_SHARED_POOL' ? await this.poolPositionOf(tx, cycle) : null,
    });
    switch (verdict.kind) {
      case 'OK':
        return;
      case 'OVER_UNALLOCATED':
        throw new BudgetAdjustmentOverUnallocatedError(verdict.availableMinor, shape.amountMinor);
      case 'BELOW_FORECAST_FLOOR':
        throw new BudgetAdjustmentBelowForecastError(verdict.costCenterId, verdict.floorMinor, verdict.afterMinor);
      case 'OVER_BASE':
        throw new BudgetAdjustmentOverBaseError(verdict.costCenterId, verdict.baseMinor);
      case 'OVER_REMAINING':
        throw new BudgetAdjustmentOverRemainingError(verdict.costCenterId, verdict.remainingMinor, verdict.usedMinor);
      case 'OVER_POOL_REMAINING':
        throw new BudgetAdjustmentOverPoolRemainingError(verdict.remainingMinor, verdict.spentMinor);
      case 'NO_BUDGET':
        throw new BudgetAdjustmentNoBudgetError(verdict.costCenterId);
    }
  }

  private async poolPositionOf(tx: DbTx, cycle: CycleRecord) {
    const delta = await this.budgets.sharedPoolDeltaOfYear(cycle.organizationId, cycle.year, tx);
    const reserve = effectiveReserveOf(cycle.sharedPoolReserveMinor, delta) ?? 0n;
    // shortcut: spending includes ended months only; include the running month when pool facts support it.
    const spentMinor = (await this.poolFacts.yearFigures(cycle.year, 12, undefined, tx)).unallocatedMinor;
    const remaining = reserve - spentMinor;
    return { remainingMinor: remaining > 0n ? remaining : 0n, spentMinor };
  }

  /**
   * The Cost Center that receives is one in use (`QĐ-87d`(1), `FIX-AD1` AD1-04): money given to a retired one sits where no Request is charged; the one that gives may be retired, since
   * it is what a department that changed its Cost Center gives from. A Cost Center that receives money and has no budget of the year is given the version of origin `ADJUSTMENT` when
   * the adjustment is approved (`R-48`): that is for a Cost Center that has nothing in the making. One whose version is being decided waits for that decision, and one whose `BM-10` waits for Finance gets its version from the proposal; an
   * adjustment that made the version first would leave the proposal with nothing to be built into (`BUDGET.CURRENT_EXISTS` for the whole year, `FIX-AD1` AD1-01). A head who
   * asks to receive for a Cost Center with no budget is held to the same (budget-review-v2 R2).
   */
  async requireReceiverReady(tx: DbTx, year: number, costCenterId: string | null): Promise<void> {
    if (costCenterId === null) return;
    await this.facts.costCenterInUse(costCenterId, tx);
    if ((await this.versions.reference(costCenterId, year, tx)) !== null) return;
    if ((await this.versions.inFlight(costCenterId, year, tx)) !== null) {
      throw new BudgetAdjustmentVersionInFlightError(costCenterId);
    }
    if ((await this.proposals.openOfCostCenters([costCenterId], year, tx)).size > 0) {
      throw new BudgetAdjustmentBudgetInPreparationError(costCenterId);
    }
  }

  /** The effective budget, what it used and the forecast of the Cost Center that gives; null when it has no budget of the year. */
  private async positionOf(
    tx: DbTx,
    year: number,
    costCenterId: string | null,
    today: BusinessDate,
  ): Promise<CostCenterPosition | null> {
    if (costCenterId === null) return null;
    const budget = (await this.budgets.yearFacts(costCenterId, [year], tx)).get(year);
    if (!budget) return null;
    const forecast = (await this.figures.forecastsOf(tx, year, [costCenterId], today)).get(costCenterId) ?? 0n;

    return {
      baseMinor: budget.baseMinor,
      reserveMinor: budget.reserveMinor,
      usedMinor: budget.heldMinor + budget.spentMinor,
      forecastMinor: forecast,
    };
  }
}
