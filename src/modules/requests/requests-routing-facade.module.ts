import { Module } from '@nestjs/common';
import { AccessRequestRepo } from './access-request/access-request.repo';
import { RoutingFactsService } from './access-request/routing-facts.service';
import { RequesterHeadConversionService } from './step-routing/requester-head-conversion.service';
import { StepTargetService } from './step-routing/step-target.service';
import { RepricingService } from './repricing/repricing.service';
import { RequestTermEndsService } from './repricing/request-term-ends.service';
import { RenewalBoundaryService } from './repricing/renewal-boundary.service';
import { RenewalRequestRepo } from './renewal-apply/renewal-request.repo';
import { BudgetCheckRepo } from './spend/budget-check.repo';
import { BudgetCheckService } from './spend/budget-check.service';
import { SpendStepRepo } from './spend/spend-step.repo';
import { SpendRoutingService } from './spend/spend-routing.service';
import { DatabaseModule } from '../../infrastructure/database/database.module';
import { AuditModule } from '../audit/audit.module';
import { OrganizationModule } from '../organization/organization.module';
import { IdentityAccessFacadeModule } from '../identity-access/identity-access-facade.module';
import { FinanceModule } from '../finance/finance.module';
import { BudgetsReadFacadeModule } from '../budgets/budgets-read-facade.module';
import { CatalogPricingFacadeModule } from '../catalog/catalog-pricing-facade.module';
import { LicensingSeatMonthFacadeModule } from '../licensing/licensing-seat-month-facade.module';
import { RequestsLateGrantReadFacadeModule } from './requests-late-grant-read-facade.module';
import { OperatingParametersModule } from '../operating-parameters/operating-parameters.module';

/** The same routing and budget check in the API and worker; organizational listeners only mark conversions. */
@Module({
  imports: [
    DatabaseModule,
    AuditModule,
    OrganizationModule,
    IdentityAccessFacadeModule,
    FinanceModule,
    BudgetsReadFacadeModule,
    CatalogPricingFacadeModule,
    LicensingSeatMonthFacadeModule,
    RequestsLateGrantReadFacadeModule,
    OperatingParametersModule,
  ],
  providers: [
    AccessRequestRepo,
    RoutingFactsService,
    StepTargetService,
    RequesterHeadConversionService,
    RepricingService,
    RenewalBoundaryService,
    RenewalRequestRepo,
    RequestTermEndsService,
    BudgetCheckRepo,
    BudgetCheckService,
    SpendStepRepo,
    SpendRoutingService,
  ],
  exports: [
    AccessRequestRepo,
    RoutingFactsService,
    StepTargetService,
    RequesterHeadConversionService,
    RepricingService,
    RenewalBoundaryService,
    RenewalRequestRepo,
    RequestTermEndsService,
    BudgetCheckRepo,
    BudgetCheckService,
    SpendStepRepo,
    SpendRoutingService,
  ],
})
export class RequestsRoutingFacadeModule {}
