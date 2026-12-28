import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database/database.module';
import { AccountRateLimitModule } from '../../infrastructure/security/account-rate-limit.module';
import { AuditModule } from '../audit/audit.module';
import { BudgetsReadFacadeModule } from '../budgets/budgets-read-facade.module';
import { BudgetsModule } from '../budgets/budgets.module';
import { CatalogModule } from '../catalog/catalog.module';
import { DevicesModule } from '../devices/devices.module';
import { IdentityAccessFacadeModule } from '../identity-access/identity-access-facade.module';
import { IdentityAccessProfileFacadeModule } from '../identity-access/identity-access-profile-facade.module';
import { LicensingModule } from '../licensing/licensing.module';
import { OperatingParametersModule } from '../operating-parameters/operating-parameters.module';
import { OrganizationModule } from '../organization/organization.module';
import { OptimizationModule } from '../optimization/optimization.module';
import { PersonnelModule } from '../personnel/personnel.module';
import { RequestsModule } from '../requests/requests.module';
import { UsageModule } from '../usage/usage.module';
import { EmployeeDashboardController } from './employee/employee-dashboard.controller';
import { EmployeeDashboardService } from './employee/employee-dashboard.service';
import { ItAdminDashboardController } from './it-admin/it-admin-dashboard.controller';
import { ItAdminDashboardFactsService } from './it-admin/it-admin-dashboard-facts.service';
import { ItAdminDashboardService } from './it-admin/it-admin-dashboard.service';
import { ManagerDashboardController } from './manager/manager-dashboard.controller';
import { ManagerDashboardService } from './manager/manager-dashboard.service';
import { PersonalDataController } from './personal-data/personal-data.controller';
import { PersonalDataFactsService } from './personal-data/personal-data-facts.service';
import { PersonalDataService } from './personal-data/personal-data.service';
import { DashboardProgressService } from './progress/dashboard-progress.service';
import { RevocationSlaController } from './revocation-sla/revocation-sla.controller';
import { RevocationSlaQueryService } from './revocation-sla/revocation-sla-query.service';
import { SpendingApproverDashboardController } from './spending-approver/spending-approver-dashboard.controller';
import { SpendingApproverDashboardService } from './spending-approver/spending-approver-dashboard.service';
import { SuperAdminDashboardController } from './super-admin/super-admin-dashboard.controller';
import { SuperAdminDashboardService } from './super-admin/super-admin-dashboard.service';

/**
 * The role overviews of operations (`US-12-15` AC-2, AC-3, AC-4, AC-7). It owns no table and no write: each section is a count read
 * through the facade of the module that owns the data, the name of the existing operation that lists the rows, or a section that says
 * its data has no source yet. Only the API mounts it.
 */
@Module({
  imports: [
    DatabaseModule,
    AuditModule,
    AccountRateLimitModule,
    BudgetsModule,
    BudgetsReadFacadeModule,
    CatalogModule,
    DevicesModule,
    OrganizationModule,
    IdentityAccessFacadeModule,
    IdentityAccessProfileFacadeModule,
    LicensingModule,
    OperatingParametersModule,
    OptimizationModule,
    PersonnelModule,
    RequestsModule,
    UsageModule,
  ],
  controllers: [
    EmployeeDashboardController,
    ManagerDashboardController,
    ItAdminDashboardController,
    SuperAdminDashboardController,
    RevocationSlaController,
    PersonalDataController,
    SpendingApproverDashboardController,
  ],
  providers: [
    DashboardProgressService,
    EmployeeDashboardService,
    ManagerDashboardService,
    ItAdminDashboardFactsService,
    ItAdminDashboardService,
    SuperAdminDashboardService,
    RevocationSlaQueryService,
    PersonalDataFactsService,
    PersonalDataService,
    SpendingApproverDashboardService,
  ],
})
export class DashboardsModule {}
