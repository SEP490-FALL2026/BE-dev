import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database/database.module';
import { AuditModule } from '../audit/audit.module';
import { CatalogPricingFacadeModule } from '../catalog/catalog-pricing-facade.module';
import { FinanceModule } from '../finance/finance.module';
import { IdentityAccessFacadeModule } from '../identity-access/identity-access-facade.module';
import { LicensingSeatMonthFacadeModule } from '../licensing/licensing-seat-month-facade.module';
import { NotificationsInAppFacadeModule } from '../notifications/notifications-in-app-facade.module';
import { OperatingParametersModule } from '../operating-parameters/operating-parameters.module';
import { OrganizationModule } from '../organization/organization.module';
import { BudgetFactsService } from './budget/budget-facts.service';
import { DecisionRepo } from './budget/decision.repo';
import { VersionRepo } from './budget/version.repo';
import { BudgetsPersistenceFacadeModule } from './budgets-persistence-facade.module';
import { CommitmentMonthFacadeService } from './commitment/commitment-month-facade.service';
import { CommitmentMonthRepo } from './commitment/month/commitment-month.repo';
import { CommitmentMonthService } from './commitment/month/commitment-month.service';
import { CycleRepo } from './cycle/cycle.repo';
import { LocalDemoBudgetCycleApi } from './public/local-demo-budget-cycle.api';
import { LocalDemoPastBudgetApi } from './public/local-demo-past-budget.api';
import { LocalDemoStockIdleTaskApi } from './public/local-demo-stock-idle-task.api';
import { SeatMonthSeatFactsService } from './seat-month/seat-month-seat-facts.service';
import { SeatMonthSubscriptionService } from './seat-month/seat-month-subscription.service';
import { SeatMonthRepo } from './seat-month/seat-month.repo';
import { SeatMonthService } from './seat-month/seat-month.service';
import { StockIdleTaskRepo } from './stock-idle-task/stock-idle-task.repo';
import { ThresholdAlertService } from './threshold/threshold-alert.service';
import { ThresholdNotifierService } from './threshold/threshold-notifier.service';
import { ThresholdRepo } from './threshold/threshold.repo';

/**
 * The demo seed command's budget cycle and seat-month writers.
 * Only loaded in the seed CLI graph; never imported by the API, worker, or another command.
 */
@Module({
  imports: [
    DatabaseModule,
    AuditModule,
    BudgetsPersistenceFacadeModule,
    CatalogPricingFacadeModule,
    FinanceModule,
    IdentityAccessFacadeModule,
    LicensingSeatMonthFacadeModule,
    NotificationsInAppFacadeModule,
    OperatingParametersModule,
    OrganizationModule,
  ],
  providers: [
    CycleRepo,
    VersionRepo,
    DecisionRepo,
    LocalDemoBudgetCycleApi,
    LocalDemoPastBudgetApi,
    StockIdleTaskRepo,
    LocalDemoStockIdleTaskApi,
    BudgetFactsService,
    CommitmentMonthFacadeService,
    CommitmentMonthRepo,
    CommitmentMonthService,
    SeatMonthRepo,
    SeatMonthSeatFactsService,
    SeatMonthSubscriptionService,
    SeatMonthService,
    ThresholdAlertService,
    ThresholdNotifierService,
    ThresholdRepo,
  ],
  exports: [LocalDemoBudgetCycleApi, LocalDemoPastBudgetApi, LocalDemoStockIdleTaskApi],
})
export class BudgetsLocalSeedFacadeModule {}
