import { Module } from '@nestjs/common';
import { CatalogModule } from '../catalog/catalog.module';
import { DataImportModule } from '../data-import/data-import.module';
import { DevicesModule } from '../devices/devices.module';
import { IdentityAccessFacadeModule } from '../identity-access/identity-access-facade.module';
import { LicensingModule } from '../licensing/licensing.module';
import { OrganizationModule } from '../organization/organization.module';
import { UsageModule } from '../usage/usage.module';
import { OnboardingController } from './onboarding.controller';
import { OnboardingService } from './onboarding.service';

/** The onboarding checklist. It owns no table: it only reads what the other modules offer. */
@Module({
  imports: [
    OrganizationModule,
    IdentityAccessFacadeModule,
    DataImportModule,
    CatalogModule,
    LicensingModule,
    DevicesModule,
    UsageModule,
  ],
  controllers: [OnboardingController],
  providers: [OnboardingService],
})
export class OnboardingModule {}
