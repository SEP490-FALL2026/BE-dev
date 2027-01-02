import { LocalDemoStockIdleTaskApi } from '../../modules/budgets/public/local-demo-stock-idle-task.api';
import { FinanceApi } from '../../modules/finance/public/finance.api';
import { LocalDemoConfirmationChallengeApi } from '../../modules/identity-access/public/local-demo-confirmation-challenge.api';
import { InstallationInspectionApi } from '../../modules/installation/public/installation-inspection.api';
import { InstallationApi } from '../../modules/installation/public/installation.api';
import { LocalDemoOutboxReaderApi } from '../../modules/notifications/public/local-demo-outbox-reader.api';
import { LocalDemoInvoiceTaskApi } from '../../modules/requests/public/local-demo-invoice-task.api';
import { LocalDemoSigningChallengeApi } from '../../modules/requests/public/local-demo-signing-challenge.api';
import { LocalDemoAllowlistApi } from '../../modules/usage/public/local-demo-allowlist.api';
import { LocalDemoCollectorApi } from '../../modules/devices/public/local-demo-collector.api';
import { INSTALLATION, INSTALLATION_OPTIONS, installationWith } from './fixture/shared-demo-v5/installation';
import type { SeedCommandArguments } from './seed.arguments';
import type { DemoSecrets } from './seed-secrets';
import { DemoAccountsApi } from '../../modules/installation/public/demo-accounts.api';
import { defineCommand, runInNestContext, writeCliFailure as fail } from '../run-command';
import { DemoRunClock, describeDemoFailure } from './demo-failure';
import { formatDemoReport, formatDemoReportJson } from './seed-report';
import { parseDemoMailboxOverrides, runSeed } from './seed-run';
import { DemoSecretsError, readDemoSecrets, seedSecretsProblem } from './seed-secrets';
import { SEED_USAGE, SeedArgumentError, parseSeedArguments } from './seed.arguments';

/** Exit codes are part of the command's contract (see --help). */
const REFUSED = 3;

/** `node dist/cli.js seed` (`pnpm ops:seed`, alias `dist/seed-cli.js`). */
export const seedCommand = defineCommand({
  usage: SEED_USAGE,
  parse: parseSeedArguments,
  argumentError: SeedArgumentError,
  crashed: (error) => `The demo dataset run failed: ${describeDemoFailure(error)}`,
  execute: async ({ command: args }) => {
    const clock = new DemoRunClock();
    const demoOverrides = parseDemoMailboxOverrides(process.env);
    const effectiveArgs: SeedCommandArguments = demoOverrides?.superAdmin
      ? { ...args, superAdminEmail: demoOverrides.superAdmin }
      : args;
    clock.enter('secrets');
    let secrets;
    try {
      secrets = effectiveArgs.secretsStdin ? await readDemoSecrets(process.stdin) : undefined;
      const problem = secrets ? seedSecretsProblem(secrets, effectiveArgs.superAdminEmail) : null;
      if (problem) {
        process.stdout.write(`REFUSED\tSECRETS\t${problem}\n`);
        return REFUSED;
      }
    } catch (error) {
      if (error instanceof DemoSecretsError) {
        process.stdout.write(`REFUSED\tSECRETS\tFORMAT\n`);
        return REFUSED;
      }
      throw error;
    }

    if (args.mode === 'check') {
      // Printed before any graph: a wrapper offers a reset after a failed check only once this line proves both passwords.
      process.stdout.write(`SECRETS\t${secrets ? 'ok' : 'not-checked'}\n`);
      // In production the graph runs the runtime-role check, the first database query of the run.
      return check();
    }
    if (!secrets) return REFUSED;
    const passwords = secrets;
    clock.enter('startup');
    return runInNestContext({
      // The graph validates the database settings only; the dataset itself goes through the HTTP API.
      graph: () => import('./seed-graph.module').then((m) => m.SeedGraphModule),
      work: async (app) => {
        const outcome = await runSeed({
          args: effectiveArgs,
          secrets: passwords,
          accounts: app.get(DemoAccountsApi),
          history: true,
          finance: app.get(FinanceApi),
          stockTasks: app.get(LocalDemoStockIdleTaskApi),
          invoiceTasks: app.get(LocalDemoInvoiceTaskApi),
          signingChallenges: app.get(LocalDemoSigningChallengeApi),
          confirmationChallenges: app.get(LocalDemoConfirmationChallengeApi),
          outboxReader: app.get(LocalDemoOutboxReaderApi),
          clock,
          bootstrap: () => bootstrap(effectiveArgs, passwords),
          allowlistSeed: app.get(LocalDemoAllowlistApi),
          collectorSeed: app.get(LocalDemoCollectorApi),
        });
        for (const warning of outcome.warnings ?? []) process.stderr.write(`warning: ${warning}\n`);
        if ('refused' in outcome) {
          process.stderr.write(`refused: ${outcome.refused}\n`);
          return outcome.wrote ? 1 : REFUSED;
        }
        process.stdout.write(args.json ? formatDemoReportJson(outcome.report) : formatDemoReport(outcome.report));

        return outcome.report.exitCode;
      },
      // Phase, time, kind, code and the fixed pg message only: no URL, no message of the error, no stack, no password.
      failed: (error) => fail(clock.failureLine(error)),
    });
  },
});

async function bootstrap(args: SeedCommandArguments, secrets: DemoSecrets): Promise<void> {
  const code = await runInNestContext({
    graph: () => import('../../modules/installation/installation.module').then((m) => m.InstallationModule),
    work: async (app) => {
      await app.get(InstallationApi).install(
        {
          ...installationWith(args.superAdminEmail),
          environment: args.environment,
          operatorReference: `SEED:${args.fixture}:${args.operator}`,
        },
        secrets.superAdminPassword,
        INSTALLATION_OPTIONS,
      );
      return 0;
    },
    failed: (error) => {
      throw error;
    },
  });
  // A graph that cannot start (its environment does not validate) returns an exit code instead of throwing.
  if (code !== 0) throw new Error(`The bootstrap graph did not start (exit ${code}).`);
}

async function check(): Promise<number> {
  return runInNestContext({
    graph: () => import('../../modules/installation/inspect/inspection-cli.module').then((m) => m.InspectionCliModule),
    work: async (app) => {
      const snapshot = await app.get(InstallationInspectionApi).seedCheck();
      const name = snapshot.organization?.replace(/[\t\r\n]/g, ' ') ?? '-';
      const environment =
        snapshot.environment === 'LOCAL_TEST' || snapshot.environment === 'SHARED' ? snapshot.environment : 'UNKNOWN';
      process.stdout.write(
        `STATE\t${snapshot.state}\nORGANIZATION\t${name}\nFIXTURE_ORGANIZATION\t${snapshot.organization === INSTALLATION.organizationName ? 'yes' : 'no'}\nENVIRONMENT\t${environment}\nCOUNTS\tdepartments=${snapshot.departments}\taccounts=${snapshot.accounts}\n`,
      );
      return snapshot.state === 'EMPTY' ? 0 : snapshot.state === 'NOT_MIGRATED' ? 3 : 2;
    },
    failed: (error) => fail(describeDemoFailure(error)),
  });
}
