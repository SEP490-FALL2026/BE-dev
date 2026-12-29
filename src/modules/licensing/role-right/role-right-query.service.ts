import { Injectable } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { CatalogApi } from '../../catalog/public/catalog.api';
import { LicenseLotApi } from '../../catalog/public/license-lot.api';
import { SubscriptionPeriodApi } from '../../catalog/public/subscription-period.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { EmployeeRecord } from '../../organization/public/organization.types';
import { AssignmentRepo, type RoleRightFacts } from '../assignment/assignment.repo';
import type { RoleRightItem, RoleRightListQueryDto } from './role-right.dto';

@Injectable()
export class RoleRightQueryService {
  constructor(
    private readonly assignments: AssignmentRepo,
    private readonly catalog: CatalogApi,
    private readonly organization: OrganizationReadApi,
    private readonly periods: SubscriptionPeriodApi,
    private readonly lots: LicenseLotApi,
  ) {}

  today(tx?: DbTx) {
    return this.organization.businessToday(new Date(), tx);
  }

  async beneficiaryOf(
    tx: DbTx,
    employeeId: string,
  ): Promise<{
    employee: EmployeeRecord | null;
    companyDomains: string[];
  }> {
    const employee = await this.organization.getEmployee(employeeId, tx);
    const companyDomains = await this.organization.getCompanyEmailDomains(tx);

    return { employee, companyDomains };
  }

  async itemOf(tx: DbTx, assignmentId: string): Promise<RoleRightItem> {
    const row = await this.assignments.roleRightById(assignmentId, tx);
    if (!row) throw new Error('The newly granted role right could not be read.');
    const [item] = await this.itemsOf([row], tx);

    return item;
  }

  async list(actor: AuthenticatedPrincipal, { page, pageSize }: RoleRightListQueryDto) {
    const today = await this.today();
    const scope = actor.roles.includes('SUPER_ADMIN') ? null : await this.scopeOf(actor.employeeId);
    const result = await this.assignments.listRoleRights({ scope, today, page, pageSize });

    return { items: await this.itemsOf(result.items), pagination: result.pagination };
  }

  private async scopeOf(employeeId: string) {
    const [subscriptionIds, lotIds] = await Promise.all([
      this.periods.getResponsibleSubscriptionIds(employeeId),
      this.lots.getResponsibleLotIds(employeeId),
    ]);

    return { subscriptionIds, lotIds };
  }

  private async itemsOf(rows: RoleRightFacts[], tx?: DbTx): Promise<RoleRightItem[]> {
    if (rows.length === 0) return [];
    const people = await this.organization.getEmployees([...new Set(rows.map((row) => row.employeeId))], tx);
    const plans = await this.catalog.getPlanSummaries([...new Set(rows.map((row) => row.planId))], tx);
    const personById = new Map(people.map((person) => [person.id, person]));
    const planById = new Map(plans.map((plan) => [plan.planId, plan]));

    return rows.map((row) => {
      const holder = personById.get(row.employeeId);
      const plan = planById.get(row.planId);
      if (!holder || !plan) throw new Error('The role right has no holder or plan.');
      const { subscriptionId, licenseLotId, employeeId, planId, ...item } = row;
      if (subscriptionId === null && licenseLotId === null) throw new Error('The role right has no source.');

      return {
        ...item,
        holder: { employeeId, employeeCode: holder.employeeCode, fullName: holder.fullName },
        application: { id: plan.applicationId, name: plan.applicationName },
        plan: { id: planId, name: plan.planName },
        source:
          subscriptionId === null
            ? { kind: 'LICENSE_LOT', licenseLotId: licenseLotId! }
            : { kind: 'SUBSCRIPTION_LINE', subscriptionId },
      };
    });
  }
}
