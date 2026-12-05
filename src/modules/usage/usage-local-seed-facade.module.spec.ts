import 'reflect-metadata';
import { MODULE_METADATA } from '@nestjs/common/constants';
import { DatabaseModule } from '../../infrastructure/database/database.module';
import { AuditModule } from '../audit/audit.module';
import { LocalDemoAllowlistApi } from './public/local-demo-allowlist.api';
import { UsageLocalSeedFacadeModule } from './usage-local-seed-facade.module';

it('loads only database and audit and exports the seed allowlist facade', () => {
  expect(Reflect.getMetadata(MODULE_METADATA.IMPORTS, UsageLocalSeedFacadeModule)).toEqual([
    DatabaseModule,
    AuditModule,
  ]);
  expect(Reflect.getMetadata(MODULE_METADATA.EXPORTS, UsageLocalSeedFacadeModule)).toEqual([LocalDemoAllowlistApi]);
});
