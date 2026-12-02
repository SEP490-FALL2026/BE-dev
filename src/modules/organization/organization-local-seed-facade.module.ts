import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database/database.module';
import { EmployeePlacementStartRepo } from './employee/first-placement-correction/employee-placement-start.repo';
import { OrganizationModule } from './organization.module';
import { LocalDemoPlacementApi } from './public/local-demo-placement.api';

/**
 * The placement side of the demo seed command: moves the start of one person's only placement one day back so that a transfer can take effect on the
 * day of the seed. Only loaded in the seed CLI graph; never imported by the API, the worker or another command.
 */
@Module({
  imports: [DatabaseModule, OrganizationModule],
  providers: [EmployeePlacementStartRepo, LocalDemoPlacementApi],
  exports: [LocalDemoPlacementApi],
})
export class OrganizationLocalSeedFacadeModule {}
