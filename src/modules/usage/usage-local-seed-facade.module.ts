import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database/database.module';
import { AuditModule } from '../audit/audit.module';
import { AllowlistRepo } from './allowlist/allowlist.repo';
import { AllowlistBackdateRepo } from './allowlist/local-demo/allowlist-backdate.repo';
import { LocalDemoAllowlistApi } from './public/local-demo-allowlist.api';

/** Loaded by the seed CLI only; never mounts usage controllers or jobs. */
@Module({
  imports: [DatabaseModule, AuditModule],
  providers: [AllowlistRepo, AllowlistBackdateRepo, LocalDemoAllowlistApi],
  exports: [LocalDemoAllowlistApi],
})
export class UsageLocalSeedFacadeModule {}
