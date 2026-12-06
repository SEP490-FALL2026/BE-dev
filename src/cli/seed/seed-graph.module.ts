import { Module } from '@nestjs/common';
import { SeedCliModule } from '../../modules/installation/seed/seed-cli.module';
import { UsageLocalSeedFacadeModule } from '../../modules/usage/usage-local-seed-facade.module';
import { DevicesLocalSeedFacadeModule } from '../../modules/devices/devices-local-seed-facade.module';

/** Adds the MF5 seed writers while preserving the installation seed graph. */
@Module({ imports: [SeedCliModule, UsageLocalSeedFacadeModule, DevicesLocalSeedFacadeModule] })
export class SeedGraphModule {}
