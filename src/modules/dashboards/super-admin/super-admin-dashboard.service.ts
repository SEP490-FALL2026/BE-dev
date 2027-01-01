import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import { fiscalYearOf } from '../../../core/fiscal-year';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { BudgetsDashboardApi } from '../../budgets/public/budgets-dashboard.api';
import { IdentityAccessApi } from '../../identity-access/public/identity-access.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { PersonnelDashboardApi } from '../../personnel/public/personnel-dashboard.api';
import type { DashboardProgress } from '../progress/dashboard-progress.policy';
import { DashboardProgressService } from '../progress/dashboard-progress.service';
import {
  assertHoldsRole,
  atSource,
  counted,
  notAvailable,
  type DashboardSection,
} from '../section/dashboard-section.policy';
import { kpi1Of } from './kpi1.policy';

export interface SuperAdminDashboard {
  asOf: BusinessDate;
  calendar: DashboardProgress['calendar'];
  kpi1: {
    year: number;
    ratioBp: number | null;
    departmentMinor: string;
    withoutCostCenterMinor: string;
    poolMinor: string;
  } | null;
  sections: Omit<DashboardProgress, 'calendar'> & {
    congestion: DashboardSection;
    backgroundJobs: DashboardSection;
    approverConfiguration: DashboardSection;
    superAdminRole: DashboardSection;
    departmentsWithoutHead: DashboardSection;
    departmentsWithoutItAdmin: DashboardSection;
    accountCandidates: DashboardSection;
    personnelNotices: DashboardSection;
  };
}

/**
 * The overview of the Super Admin (`US-12-15` AC-7, `SPEC-D6-I` I6 KPI-1): operational counts/sources across the organization
 * alongside the annual KPI-1 software-spend ratio (`P / (P + C + K)`), without listing per-seat or approval details.
 */
@Injectable()
export class SuperAdminDashboardService {
  constructor(
    private readonly organizationReads: OrganizationReadApi,
    private readonly identity: IdentityAccessApi,
    private readonly personnel: PersonnelDashboardApi,
    private readonly progress: DashboardProgressService,
    private readonly budgets: BudgetsDashboardApi,
  ) {}

  /** Throws DashboardRefusedError for a caller without the Super Admin role. */
  async overview(actor: AuthenticatedPrincipal): Promise<SuperAdminDashboard> {
    assertHoldsRole(actor.roles, 'SUPER_ADMIN');
    const today = await this.organizationReads.businessToday();
    const facts = await this.organizationReads.getOnboardingFacts();
    const usable = await this.identity.findUsableItAdminEmployeeIds(
      facts.departmentsByItAdmin.flatMap((department) =>
        department.itAdminEmployeeId ? [department.itAdminEmployeeId] : [],
      ),
    );
    const withoutItAdmin = facts.departmentsByItAdmin.filter(
      (department) =>
        department.itAdminEmployeeId === null ||
        department.itAdminStatus !== 'ACTIVE' ||
        !usable.has(department.itAdminEmployeeId),
    ).length;
    const notices = await this.personnel.noticesAwaitingHandling();
    // The whole company: the progress of the departures and the transfers, the seats of the pools got back, the plans short of admins (SPEC P21).
    const { calendar, ...progress } = await this.progress.read(today, {});
    const year = fiscalYearOf(today);
    const split = await this.budgets.softwareSpendSplitOf(year);
    const kpi1 = split ? kpi1Of(split) : null;

    return {
      asOf: today,
      calendar,
      kpi1:
        split && kpi1
          ? {
              year,
              ratioBp: kpi1.ratioBp,
              departmentMinor: split.departmentMinor.toString(),
              withoutCostCenterMinor: split.withoutCostCenterMinor.toString(),
              poolMinor: kpi1.poolMinor.toString(),
            }
          : null,
      sections: {
        ...progress,
        congestion: atSource('stepCongestionList'),
        backgroundJobs: notAvailable('NO_DATA_SOURCE'),
        approverConfiguration: atSource('appUserList'),
        superAdminRole: atSource('superAdminWatchGet'),
        departmentsWithoutHead: counted(facts.departmentsWithoutHead.length, 'departmentWarningList'),
        departmentsWithoutItAdmin: counted(withoutItAdmin, 'departmentWarningList'),
        accountCandidates: atSource('accountCandidatesList'),
        personnelNotices: counted(notices, 'personnelNoticeList'),
      },
    };
  }
}
