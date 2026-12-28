import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database/database.module';
import { CatalogPricingFacadeModule } from '../catalog/catalog-pricing-facade.module';
import { LicensingSeatMonthFacadeModule } from '../licensing/licensing-seat-month-facade.module';
import { OrganizationModule } from '../organization/organization.module';
import { SettledNextYearRepo } from './late-grant/settled-next-year.repo';
import { SettledNextYearService } from './late-grant/settled-next-year.service';

/** Shares late-grant facts with the request routing, API, and background work graphs. */
@Module({
  imports: [DatabaseModule, CatalogPricingFacadeModule, LicensingSeatMonthFacadeModule, OrganizationModule],
  providers: [SettledNextYearRepo, SettledNextYearService],
  exports: [SettledNextYearRepo, SettledNextYearService],
})
export class RequestsLateGrantReadFacadeModule {}
