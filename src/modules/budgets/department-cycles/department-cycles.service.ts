import { Injectable } from '@nestjs/common';
import { pageOf } from '../../../core/application/pagination';
import { fromDateColumn } from '../../../core/business-date';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { BudgetFactsService } from '../budget/budget-facts.service';
import { BudgetNotYourCostCenterError } from '../budget/budget.errors';
import { cycleStateOf } from '../cycle/cycle.policy';
import type { DepartmentCyclesQueryDto } from './department-cycles.dto';
import { DepartmentCycleDepartmentNotFoundError } from './department-cycles.errors';
import { DepartmentCyclesRepo } from './department-cycles.repo';

@Injectable()
export class DepartmentCyclesService {
  constructor(
    private readonly organization: OrganizationReadApi,
    private readonly facts: BudgetFactsService,
    private readonly cycles: DepartmentCyclesRepo,
  ) {}

  async list(actor: AuthenticatedPrincipal, id: string, { page, pageSize }: DepartmentCyclesQueryDto) {
    const wholeCompany = actor.roles.includes('FINANCE') || (await this.facts.isSpendingApprover(actor.employeeId));
    if (!wholeCompany && (await this.organization.getHeadedDepartment(actor.employeeId))?.departmentId !== id) {
      throw new BudgetNotYourCostCenterError();
    }
    if (!(await this.organization.getDepartmentBrief(id))) throw new DepartmentCycleDepartmentNotFoundError();

    const [history, current, organizationId, today] = await Promise.all([
      this.organization.getUnitCostCenterHistory([id]),
      this.organization.getUnitCostCenterIds([id]),
      this.facts.organizationId(),
      this.organization.businessToday(new Date()),
    ]);
    const currentId = current.get(id) ?? null;
    const ids = new Set(history.get(id) ?? []);
    if (currentId !== null) ids.add(currentId);
    if (ids.size === 0) return pageOf([], 0, page, pageSize);

    const costCenters = (await this.organization.costCentersByIds([...ids])).map(({ id, code }) => ({ id, code }));
    const { rows, total } = await this.cycles.page({
      organizationId,
      costCenters,
      currentId,
      wholeCompany,
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    return pageOf(
      rows.map((row) => {
        const submissionDeadline = fromDateColumn(row.submissionDeadline);
        return {
          year: row.year,
          costCenter: { id: row.costCenterId, code: row.code },
          cycleState: cycleStateOf({ openedAt: row.openedAt, submissionDeadline }, today),
          submissionDeadline,
          decisionDeadline: fromDateColumn(row.decisionDeadline),
          proposalState: row.proposalState,
          latestVersionState: row.latestVersionState,
        };
      }),
      total,
      page,
      pageSize,
    );
  }
}
