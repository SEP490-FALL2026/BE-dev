import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database/database.module';
import { ObjectStorageModule } from '../../infrastructure/object-storage/object-storage.module';
import { IdentityAccessFacadeModule } from './identity-access-facade.module';
import { IdentityAccessProfileApi } from './public/identity-access-profile.api';

/** Exposes self-service profile binary export for API dashboards without mounting ObjectStorageModule in CLI graphs. */
@Module({
  imports: [DatabaseModule, ObjectStorageModule, IdentityAccessFacadeModule],
  providers: [IdentityAccessProfileApi],
  exports: [IdentityAccessProfileApi],
})
export class IdentityAccessProfileFacadeModule {}
