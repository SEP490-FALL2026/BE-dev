import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database/database.module';
import { CatalogPricingFacadeModule } from '../catalog/catalog-pricing-facade.module';
import { LicensingSeatMonthFacadeModule } from '../licensing/licensing-seat-month-facade.module';
import { OrganizationModule } from '../organization/organization.module';
import { BudgetsPersistenceFacadeModule } from './budgets-persistence-facade.module';
import { BudgetsReadApi } from './public/budgets-read.api';
import { NextYearKeptContributions } from './public/budgets.extension-points';
import { RunningUncommittedFactsService } from './running-uncommitted/running-uncommitted-facts.service';
import { RunningUncommittedRepo } from './running-uncommitted/running-uncommitted.repo';

/** Budget, commitment, and running-uncommitted facts shared by API and worker without mounting HTTP or lifecycle listeners. */
@Module({
  imports: [
    DatabaseModule,
    OrganizationModule,
    CatalogPricingFacadeModule,
    LicensingSeatMonthFacadeModule,
    BudgetsPersistenceFacadeModule,
  ],
  providers: [RunningUncommittedRepo, RunningUncommittedFactsService, BudgetsReadApi, NextYearKeptContributions],
  exports: [
    BudgetsPersistenceFacadeModule,
    RunningUncommittedRepo,
    RunningUncommittedFactsService,
    BudgetsReadApi,
    NextYearKeptContributions,
  ],
})
export class BudgetsReadFacadeModule {}
