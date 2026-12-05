import { Module, type Type } from '@nestjs/common';
import { AppModule } from '../../src/app/app.module';
import { AiPurgeCliModule } from '../../src/cli/ai-purge/ai-purge-cli.module';
import { CostCenterDirectionRootCliModule } from '../../src/cli/cost-center-direction/cost-center-direction-cli.module';
import { RecoveryCliModule } from '../../src/cli/recover/recover-cli.module';
import { RecordSuperAdminEventCliModule } from '../../src/cli/record-super-admin-event/record-super-admin-event-cli.module';
import { SeedCliModule } from '../../src/modules/installation/seed/seed-cli.module';
import { SeedGraphModule } from '../../src/cli/seed/seed-graph.module';
import { InspectionCliModule } from '../../src/modules/installation/inspect/inspection-cli.module';
import { InstallationModule } from '../../src/modules/installation/installation.module';
import { MigrationPreflightCliModule } from '../../src/modules/installation/migration-preflight/migration-preflight-cli.module';
import { WorkerModule } from '../../src/worker/worker.module';

@Module({ imports: [WorkerModule.forTransport('bullmq')] })
export class BullmqWorkerGraph {}

/**
 * Every Nest graph a process boots: the API, the worker and each out-of-HTTP command (`db-roles` has none). The gates that read the
 * graph (`extension-wiring`, `module-graph` R10) judge all of them. A spec that imports this file mocks `@nestjs/config` first (the real
 * configuration modules load an env file the moment they are imported).
 */
export const PROCESS_GRAPHS: readonly (readonly [string, Type<unknown>])[] = [
  ['AppModule', AppModule],
  ['WorkerModule', WorkerModule],
  // Both transports have the same business imports and worker wiring exceptions.
  ['WorkerModule', BullmqWorkerGraph],
  ['InstallationModule', InstallationModule],
  ['RecoveryCliModule', RecoveryCliModule],
  ['RecordSuperAdminEventCliModule', RecordSuperAdminEventCliModule],
  ['InspectionCliModule', InspectionCliModule],
  ['MigrationPreflightCliModule', MigrationPreflightCliModule],
  ['AiPurgeCliModule', AiPurgeCliModule],
  ['CostCenterDirectionRootCliModule', CostCenterDirectionRootCliModule],
  ['SeedCliModule', SeedCliModule],
  // The same seed process with its two local projection writers; keep its existing extension-point contract.
  ['SeedCliModule', SeedGraphModule],
];
