import { Injectable, OnModuleInit } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import {
  CarriedOverContributions,
  type CarriedOverContribution,
  type CarriedOverRow,
} from '../../budgets/public/budgets.extension-points';
import { CarriedOverRowsService, sumApprovedCarriedOver } from '../carried-over-rows/carried-over-rows.service';
import { YearStartCarriedOverService } from './year-start-carried-over.service';

/**
 * Tells the budgets what each Cost Center carries into the year they make the budget for (`QĐ-111ac`, `QĐ-111k`, `SPEC §4.2.1`):
 * both `carriedOverOf` (sum of `APPROVED` rows) and `carriedOverRowsOf` (`APPROVED` + `PENDING_SPEND`) read from the single
 * `CarriedOverRowsService` source without locking or writing. It adds itself to the budgets' contributions when the module starts,
 * so the budgets never import this module (ADR-0016).
 */
@Injectable()
export class CarriedOverListener implements CarriedOverContribution, OnModuleInit {
  /** The extension points this class registers with (gate extension-wiring, R1). */
  static readonly binds = [CarriedOverContributions] as const;

  constructor(
    private readonly contributions: CarriedOverContributions,
    private readonly carried: YearStartCarriedOverService,
    private readonly rows: CarriedOverRowsService,
  ) {}

  onModuleInit(): void {
    this.contributions.add('requests.carried-over', this);
  }

  async carriedOverOf(costCenterIds: readonly string[], year: number, tx?: DbTx): Promise<Map<string, bigint>> {
    if (costCenterIds.length === 0) return new Map();

    return sumApprovedCarriedOver(await this.carriedOverRowsOf(year, tx), costCenterIds);
  }

  carriedOverRowsOf(year: number, tx?: DbTx): Promise<CarriedOverRow[]> {
    return this.rows.rowsOf(
      year,
      (own, organizationId, targetYear, now, today) =>
        this.carried.judgeApproved(own, organizationId, targetYear, now, today),
      tx,
    );
  }

  lateGrantCarriesOf(year: number, tx?: DbTx) {
    return this.carried.lateGrantCarriesOf(year, tx);
  }
}
