import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database/database.module';
import { LocalDemoOutboxRepo } from './email/local-demo-outbox.repo';
import { LocalDemoOutboxReaderApi } from './public/local-demo-outbox-reader.api';

/** Only loaded in `SeedCliModule`; never imported by API, worker, or other commands. */
@Module({
  imports: [DatabaseModule],
  providers: [LocalDemoOutboxRepo, LocalDemoOutboxReaderApi],
  exports: [LocalDemoOutboxReaderApi],
})
export class NotificationsLocalSeedFacadeModule {}
