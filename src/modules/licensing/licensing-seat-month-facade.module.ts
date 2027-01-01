import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database/database.module';
import { CatalogPricingFacadeModule } from '../catalog/catalog-pricing-facade.module';
import { AssignmentChainRepo } from './seat-history/assignment-chain.repo';
import { AssignmentRequestTermRepo } from './seat-history/assignment-request-term.repo';
import { AssignmentSeatMonthRepo } from './seat-history/assignment-seat-month.repo';
import { LicensingSeatMonthApi } from './public/licensing-seat-month.api';
import { SubscriptionLineTargetRepo } from './subscription-renewal/lines/subscription-line-target.repo';
import { SubscriptionRenewalRepo } from './subscription-renewal/subscription-renewal.repo';

/** Read-only seat-month and renewal target facade shared with `BudgetsReadFacadeModule` without mounting HTTP or `LicensingModule`. */
@Module({
  imports: [DatabaseModule, CatalogPricingFacadeModule],
  providers: [
    AssignmentChainRepo,
    AssignmentRequestTermRepo,
    AssignmentSeatMonthRepo,
    SubscriptionRenewalRepo,
    SubscriptionLineTargetRepo,
    LicensingSeatMonthApi,
  ],
  exports: [
    AssignmentChainRepo,
    AssignmentSeatMonthRepo,
    SubscriptionRenewalRepo,
    SubscriptionLineTargetRepo,
    LicensingSeatMonthApi,
  ],
})
export class LicensingSeatMonthFacadeModule {}
