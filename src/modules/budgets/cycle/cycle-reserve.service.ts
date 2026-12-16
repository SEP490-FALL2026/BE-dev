import { Injectable } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { OperatingParametersApi } from '../../operating-parameters/public/operating-parameters.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { BudgetFactsRepo } from '../budget/budget-facts.repo';
import { BudgetCycleReserveOverAllocationError, BudgetCycleReserveOverShareCapError } from '../budget/budget.errors';
import { effectiveReserveOf } from '../budget/budget.policy';
import { VersionRepo } from '../budget/version.repo';
import { CarriedOverContributions } from '../public/budgets.extension-points';
import {
  allDepartmentsApprovedOf,
  reserveShareOf,
  type CycleChangePlan,
  type CycleState,
  type CycleUpdate,
} from './cycle.policy';
import type { CycleRecord } from './cycle.repo';

/** Reads and checks the reserve under the cycle lock; list reads are batched across years. */
@Injectable()
export class CycleReserveService {
  constructor(
    private readonly parameters: OperatingParametersApi,
    private readonly organizationReads: OrganizationReadApi,
    private readonly budgets: BudgetFactsRepo,
    private readonly versions: VersionRepo,
    private readonly carried: CarriedOverContributions,
  ) {}

  /** Sum of APPROVED carried-over rows across all Cost Centers for `year` (`SPEC §4.2.5(b)`). */
  async approvedCarriedOverTotal(year: number, tx?: DbTx): Promise<bigint> {
    return (await this.carried.rowsOf(year, tx))
      .filter((row) => row.group === 'APPROVED')
      .reduce((sum, row) => sum + row.amountMinor, 0n);
  }

  async thresholds(tx?: DbTx) {
    const warnPercent = Number(await this.parameters.getValue('SHARED_POOL_RESERVE_WARN_PERCENT', tx));
    const capPercent = Number(await this.parameters.getValue('SHARED_POOL_RESERVE_CAP_PERCENT', tx));
    return { warnPercent, capPercent };
  }

  async checkShare(ceiling: bigint, reserve: bigint | null, tx: DbTx): Promise<void> {
    const thresholds = await this.thresholds(tx);
    if (reserveShareOf({ annualCeilingMinor: ceiling, reserveMinor: reserve, ...thresholds }) === 'OVER_CAP') {
      const percent = ceiling === 0n ? 0 : Number(((reserve ?? 0n) * 10_000n) / ceiling) / 100;
      throw new BudgetCycleReserveOverShareCapError(percent, thresholds.capPercent);
    }
  }

  async requireChange(
    tx: DbTx,
    cycle: CycleRecord,
    update: CycleUpdate,
    plan: Extract<CycleChangePlan, { kind: 'CHANGE' | 'NOTHING' }>,
    state: CycleState,
  ): Promise<void> {
    const ceiling = update.annualCeilingMinor ?? cycle.annualCeilingMinor;
    const reserve = update.sharedPoolReserveMinor ?? cycle.sharedPoolReserveMinor;
    if (update.sharedPoolReserveMinor !== undefined || (plan.kind === 'CHANGE' && plan.ceilingChanged)) {
      await this.checkShare(ceiling, reserve, tx);
    }
    if (plan.kind === 'NOTHING' || !plan.reserveChanged || state === 'DRAFT') return;
    const delta = await this.budgets.sharedPoolDeltaOfYear(cycle.organizationId, cycle.year, tx);
    const available = ceiling - (effectiveReserveOf(reserve, delta) ?? 0n);
    const allocated = await this.budgets.allocatedOfYear(cycle.organizationId, cycle.year, tx);
    if (allocated > available) throw new BudgetCycleReserveOverAllocationError(allocated, available);
  }

  async allDepartmentsApproved(cycle: CycleRecord, tx?: DbTx): Promise<boolean> {
    const departments = await this.organizationReads.getActiveDepartmentIds(cycle.year, tx);
    const centers = await this.organizationReads.getUnitCostCenterIds(departments, tx);
    const approved = await this.versions.costCentersApprovedInYear(cycle.organizationId, cycle.year, tx);
    return allDepartmentsApprovedOf(departments, centers, approved);
  }

  async approvedYearsOf(cycles: readonly CycleRecord[]): Promise<Set<number>> {
    if (cycles.length === 0) return new Set();
    const years = cycles.map((cycle) => cycle.year);
    const ids = await this.organizationReads.getActiveDepartmentIds(Math.max(...years));
    const departments = await this.organizationReads.getDepartmentBriefs(ids);
    const centers = await this.organizationReads.getUnitCostCenterIds(ids);
    const approved = await this.versions.costCentersApprovedInYears(cycles[0].organizationId, years);
    return new Set(
      years.filter((year) =>
        allDepartmentsApprovedOf(
          departments
            .filter((department) => department.effectiveFrom <= `${year}-12-31`)
            .map((department) => department.id),
          centers,
          approved.get(year) ?? new Set(),
        ),
      ),
    );
  }

  async inReview(cycle: CycleRecord, tx?: DbTx): Promise<boolean> {
    return (await this.versions.yearsWithVersionInReview(cycle.organizationId, [cycle.year], tx)).has(cycle.year);
  }

  async inReviewYearsOf(cycles: readonly CycleRecord[]): Promise<Set<number>> {
    if (cycles.length === 0) return new Set();
    return this.versions.yearsWithVersionInReview(
      cycles[0].organizationId,
      cycles.map((cycle) => cycle.year),
    );
  }
}
