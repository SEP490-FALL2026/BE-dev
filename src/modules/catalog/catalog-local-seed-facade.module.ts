import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database/database.module';
import { LocalDemoSubscriptionApi } from './public/local-demo/local-demo-subscription.api';
import { SubscriptionBackdateRepo } from './subscription/local-demo/subscription-backdate.repo';

/**
 * The subscription backdate side of the demo seed command: moves `created_at` back for freshly seeded demo
 * subscriptions so historical billing periods exist on day D0. Only loaded in the seed CLI graph; never imported by
 * the API, the worker or another command.
 */
@Module({
  imports: [DatabaseModule],
  providers: [SubscriptionBackdateRepo, LocalDemoSubscriptionApi],
  exports: [LocalDemoSubscriptionApi],
})
export class CatalogLocalSeedFacadeModule {}
