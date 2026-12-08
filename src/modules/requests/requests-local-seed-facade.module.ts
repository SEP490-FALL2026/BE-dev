import { Module } from '@nestjs/common';
import { ConfirmationCodeStoreModule } from '../../infrastructure/confirmation-code/confirmation-code-store.module';
import { DatabaseModule } from '../../infrastructure/database/database.module';
import { InvoiceTaskRepo } from './invoice-task/invoice-task.repo';
import { LocalDemoInvoiceTaskApi } from './public/local-demo-invoice-task.api';
import { LocalDemoSigningChallengeApi } from './public/local-demo-signing-challenge.api';

/** Only loaded in `SeedCliModule`; never imported by API, worker, or other commands. */
@Module({
  imports: [DatabaseModule, ConfirmationCodeStoreModule],
  providers: [LocalDemoSigningChallengeApi, InvoiceTaskRepo, LocalDemoInvoiceTaskApi],
  exports: [LocalDemoSigningChallengeApi, LocalDemoInvoiceTaskApi],
})
export class RequestsLocalSeedFacadeModule {}
