import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database/database.module';
import { CatalogPricingFacadeModule } from './catalog-pricing-facade.module';
import { LocalDemoSeatHistoryApi } from './public/local-demo/local-demo-seat-history.api';
import { LocalDemoSubscriptionApi } from './public/local-demo/local-demo-subscription.api';
import { SeatLedgerRepo } from './subscription-line/ledger/seat-ledger.repo';
import { SubscriptionBackdateRepo } from './subscription/local-demo/subscription-backdate.repo';

/**
 * The subscription backdate and historical seat ledger side of the demo seed command. Only loaded in the seed CLI
 * graph; never imported by the API, the worker or another command.
 */
@Module({
  imports: [DatabaseModule, CatalogPricingFacadeModule],
  providers: [SubscriptionBackdateRepo, LocalDemoSubscriptionApi, SeatLedgerRepo, LocalDemoSeatHistoryApi],
  exports: [LocalDemoSubscriptionApi, LocalDemoSeatHistoryApi],
})
export class CatalogLocalSeedFacadeModule {}
