import { Module } from '@nestjs/common';
import { ConfirmationCodeStoreModule } from '../../infrastructure/confirmation-code/confirmation-code-store.module';
import { DatabaseModule } from '../../infrastructure/database/database.module';
import { IdentityAccessFacadeModule } from './identity-access-facade.module';
import { LocalDemoAccountApi } from './public/local-demo-account.api';
import { LocalDemoConfirmationChallengeApi } from './public/local-demo-confirmation-challenge.api';

/**
 * The account side of `pnpm ops:seed`: demo accounts through the account contracts, and where the code of a confirmation the seed asks for
 * was queued. Only those two command graphs load it (module-graph.spec.ts); never the API, the worker or another command.
 */
@Module({
  imports: [DatabaseModule, ConfirmationCodeStoreModule, IdentityAccessFacadeModule],
  providers: [LocalDemoAccountApi, LocalDemoConfirmationChallengeApi],
  exports: [LocalDemoAccountApi, LocalDemoConfirmationChallengeApi],
})
export class IdentityAccessLocalSeedFacadeModule {}
