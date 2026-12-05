import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database/database.module';
import { PurchaseInvoiceSigningRepo } from './purchase-invoice/signing/purchase-invoice-signing.repo';
import { LocalDemoSigningChallengeApi } from './public/local-demo-signing-challenge.api';
import { InvoiceTaskRepo } from './invoice-task/invoice-task.repo';
import { LocalDemoInvoiceTaskApi } from './public/local-demo-invoice-task.api';

/** Only loaded in `SeedCliModule`; never imported by API, worker, or other commands. */
@Module({
  imports: [DatabaseModule],
  providers: [PurchaseInvoiceSigningRepo, LocalDemoSigningChallengeApi, InvoiceTaskRepo, LocalDemoInvoiceTaskApi],
  exports: [LocalDemoSigningChallengeApi, LocalDemoInvoiceTaskApi],
})
export class RequestsLocalSeedFacadeModule {}
