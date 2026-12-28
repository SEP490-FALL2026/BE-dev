import { Injectable } from '@nestjs/common';
import { pageOf } from '../../../core/application/pagination';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { BudgetCycleNotFoundError, BudgetNotYourCostCenterError } from '../budget/budget.errors';
import { BudgetFactsService } from '../budget/budget-facts.service';
import { CycleRepo } from '../cycle/cycle.repo';
import { CarriedOverContributions } from '../public/budgets.extension-points';
import { CarriedOverCommitmentRepo } from './carried-over-commitment.repo';
import type { CarriedOverItemWire, CarriedOverPageWire, CarriedOverQueryDto } from './carried-over.dto';

/**
 * Reconciliation list of requests carrying amounts into a budget cycle year for a Cost Center (`SPEC §4.2.4`).
 * Reads from the single `CarriedOverContributions.rowsOf` source so `totals.approved` and `totals.pendingSpend`
 * always match `carriedOverNextYear` and `pendingCarriedOver` on baseline and version screens.
 */
@Injectable()
export class CarriedOverService {
  constructor(
    private readonly facts: BudgetFactsService,
    private readonly cycles: CycleRepo,
    private readonly carried: CarriedOverContributions,
    private readonly commitments: CarriedOverCommitmentRepo,
  ) {}

  /**
   * Lists paginated carried-over rows sorted by `(group, requestId)` plus full-Cost-Center group totals.
   * For a MANAGER, scope is verified BEFORE reading cycle or carried-over rows (`VD-17`).
   */
  async list(actor: AuthenticatedPrincipal, year: number, query: CarriedOverQueryDto): Promise<CarriedOverPageWire> {
    const wholeCompany = actor.roles.includes('FINANCE') || (await this.facts.isSpendingApprover(actor.employeeId));
    if (!wholeCompany) await this.requireOwnCostCenter(actor, year, query.costCenterId);

    const cycle = await this.cycles.findByYear(await this.facts.organizationId(), year);
    if (!cycle) throw new BudgetCycleNotFoundError();

    const [money, allRows, extras] = await Promise.all([
      this.facts.formatter(cycle.currency),
      this.carried.rowsOf(year),
      this.carried.lateGrantCarriesOf(year),
    ]);
    const persistedCenters = await this.commitments.costCentersOf(
      extras.filter((row) => row.costCenterId === null).map((row) => row.requestId),
      year,
    );
    const lateGrantCarries = extras
      .filter((row) => (row.costCenterId ?? persistedCenters.get(row.requestId)) === query.costCenterId)
      .sort((a, b) => a.requestId.localeCompare(b.requestId) || a.employeeId.localeCompare(b.employeeId))
      .map(({ requestId, employeeId, extraMonths, amountMinor, grantedOn }) => ({
        requestId,
        employeeId,
        extraMonths,
        amount: money(amountMinor),
        grantedOn,
      }));
    const matching = allRows
      .filter((row) => row.costCenterId === query.costCenterId && row.amountMinor > 0n)
      .sort((a, b) => a.group.localeCompare(b.group) || a.requestId.localeCompare(b.requestId));

    let approvedMinor = 0n;
    let pendingSpendMinor = 0n;
    for (const row of matching) {
      if (row.group === 'APPROVED') approvedMinor += row.amountMinor;
      else pendingSpendMinor += row.amountMinor;
    }

    const start = (query.page - 1) * query.pageSize;
    const items: CarriedOverItemWire[] = matching.slice(start, start + query.pageSize).map((row) => ({
      requestId: row.requestId,
      applicationName: row.applicationName,
      planName: row.planName,
      departmentId: row.departmentId,
      group: row.group,
      amount: money(row.amountMinor),
      state: row.state,
    }));

    return {
      ...pageOf(items, matching.length, query.page, query.pageSize),
      lateGrantCarries,
      totals: {
        approved: money(approvedMinor),
        pendingSpend: money(pendingSpendMinor),
      },
    };
  }

  private async requireOwnCostCenter(actor: AuthenticatedPrincipal, year: number, costCenterId: string): Promise<void> {
    const today = await this.facts.today(new Date());
    const units = await this.facts.headedUnitsFor(actor.employeeId, today, year);
    if (!units.some((unit) => unit.costCenter?.id === costCenterId)) {
      throw new BudgetNotYourCostCenterError();
    }
  }
}
