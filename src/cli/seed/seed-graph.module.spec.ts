import 'reflect-metadata';
import { MODULE_METADATA } from '@nestjs/common/constants';
import { SeedCliModule } from '../../modules/installation/seed/seed-cli.module';
import { UsageLocalSeedFacadeModule } from '../../modules/usage/usage-local-seed-facade.module';
import { DevicesLocalSeedFacadeModule } from '../../modules/devices/devices-local-seed-facade.module';
import { SeedGraphModule } from './seed-graph.module';

it('extends the existing seed graph with only the two MF5 operational facades', () => {
  expect(Reflect.getMetadata(MODULE_METADATA.IMPORTS, SeedGraphModule)).toEqual([
    SeedCliModule,
    UsageLocalSeedFacadeModule,
    DevicesLocalSeedFacadeModule,
  ]);
});
