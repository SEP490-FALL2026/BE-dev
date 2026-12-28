import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { VersionRepo } from '../budget/version.repo';
import type { CycleRecord } from '../cycle/cycle.repo';
import { ThresholdAlertService, type BaseDropWatch } from '../threshold/threshold-alert.service';
import { VersionAdjustmentCreationService } from '../version/version-adjustment-creation.service';
import type { AdjustmentRecord } from './budget-adjustment.repo';
import { BudgetAdjustmentJudgeService } from './budget-adjustment-judge.service';

/**
 * What an approval does to the budget (`QĐ-111ag`, `R-48`), in the transaction that approves it (the transfer Finance makes, budget-review-v2 R3), which holds the locks of
 * the cycle and of the year of each Cost Center. Every condition is looked at again on the figures of today. Transfers change nothing stored on the Cost Centers, since the effective budget is the approved version with the adjustments approved for it, except that a Cost Center that receives money and has no budget of the
 * year is given the approved version of origin `ADJUSTMENT` (its id is what the adjustment keeps, so that the amount is counted once).
 */
@Injectable()
export class BudgetAdjustmentApplyService {
  constructor(
    private readonly judge: BudgetAdjustmentJudgeService,
    private readonly versions: VersionRepo,
    private readonly versionMaker: VersionAdjustmentCreationService,
    private readonly thresholds: ThresholdAlertService,
  ) {}

  /**
   * The id of the version made for the Cost Center that receives, or null when none was needed. Throws every refusal of `BudgetAdjustmentJudgeService.require`, which holds the
   * ones about the Cost Center that receives (a version still being decided, a proposal that waits).
   */
  async apply(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    cycle: CycleRecord,
    adjustment: AdjustmentRecord,
    today: BusinessDate,
    now: Date,
  ): Promise<string | null> {
    await this.judge.require(tx, cycle, adjustment, today);
    const receiver = adjustment.toCostCenterId;
    if (receiver === null || (await this.versions.reference(receiver, adjustment.year, tx)) !== null) return null;

    // The version takes the commitments that waited for a budget (R-48): the use of the Cost Center now counts them against a base that did not exist, which is the one change
    // of the use an approval makes, and so the one place it tells a threshold (`RV-2`). The base of another adjustment of a Cost Center that has a budget moves no use and tells nothing (R-28).
    const watch = await this.thresholds.watch(tx, [{ costCenterId: receiver, year: adjustment.year }]);
    const versionId = await this.versionMaker.make(tx, actor, {
      organizationId: adjustment.organizationId,
      costCenterId: receiver,
      year: adjustment.year,
      amountMinor: adjustment.amountMinor,
      currency: adjustment.currency,
      madeByEmployeeId: adjustment.createdByEmployeeId,
      deciderRole: 'FINANCE',
      now,
    });
    await this.thresholds.settle(tx, watch, now);

    return versionId;
  }

  /** Reads the source Cost Center's effective base before an approved TRANSFER/TO_SHARED_POOL lowers it; null for other kinds. */
  watchSourceBase(tx: DbTx, adjustment: AdjustmentRecord): Promise<BaseDropWatch | null> {
    if (
      (adjustment.kind !== 'TRANSFER' && adjustment.kind !== 'TO_SHARED_POOL') ||
      adjustment.fromCostCenterId === null
    ) {
      return Promise.resolve(null);
    }

    return this.thresholds.watchBase(tx, [{ costCenterId: adjustment.fromCostCenterId, year: adjustment.year }]);
  }

  /** Evaluates threshold crossings on the lowered source base after the approval is recorded. */
  async settleSourceBase(tx: DbTx, watch: BaseDropWatch | null, now: Date): Promise<void> {
    if (watch !== null) await this.thresholds.settleBase(tx, watch, now);
  }
}
