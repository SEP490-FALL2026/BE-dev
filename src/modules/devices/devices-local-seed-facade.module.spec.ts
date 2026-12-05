import 'reflect-metadata';
import { MODULE_METADATA } from '@nestjs/common/constants';
import { DatabaseModule } from '../../infrastructure/database/database.module';
import { AuditModule } from '../audit/audit.module';
import { LocalDemoCollectorApi } from './public/local-demo-collector.api';
import { DevicesLocalSeedFacadeModule } from './devices-local-seed-facade.module';

it('loads only database and audit and exports the seed collector facade', () => {
  expect(Reflect.getMetadata(MODULE_METADATA.IMPORTS, DevicesLocalSeedFacadeModule)).toEqual([
    DatabaseModule,
    AuditModule,
  ]);
  expect(Reflect.getMetadata(MODULE_METADATA.EXPORTS, DevicesLocalSeedFacadeModule)).toEqual([LocalDemoCollectorApi]);
});
