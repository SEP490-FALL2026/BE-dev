import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database/database.module';
import { ConfirmationChallengeRepo } from './confirmation/confirmation-challenge.repo';
import { IdentityAccessFacadeModule } from './identity-access-facade.module';
import { LocalDemoAccountApi } from './public/local-demo-account.api';
import { LocalDemoConfirmationChallengeApi } from './public/local-demo-confirmation-challenge.api';

/**
 * The account side of `pnpm ops:seed`: demo accounts through the account contracts, and where the code of a confirmation the seed asks for
 * was queued. Only those two command graphs load it (module-graph.spec.ts); never the API, the worker or another command.
 */
@Module({
  imports: [DatabaseModule, IdentityAccessFacadeModule],
  providers: [LocalDemoAccountApi, ConfirmationChallengeRepo, LocalDemoConfirmationChallengeApi],
  exports: [LocalDemoAccountApi, LocalDemoConfirmationChallengeApi],
})
export class IdentityAccessLocalSeedFacadeModule {}
