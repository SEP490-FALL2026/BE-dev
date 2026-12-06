import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database/database.module';
import { AuditModule } from '../audit/audit.module';
import { RegistryRepo } from './registry/registry.repo';
import { CollectorBackdateRepo } from './registry/local-demo/collector-backdate.repo';
import { LocalDemoCollectorApi } from './public/local-demo-collector.api';

/** Loaded by the seed CLI only; never mounts devices controllers or jobs. */
@Module({
  imports: [DatabaseModule, AuditModule],
  providers: [RegistryRepo, CollectorBackdateRepo, LocalDemoCollectorApi],
  exports: [LocalDemoCollectorApi],
})
export class DevicesLocalSeedFacadeModule {}
