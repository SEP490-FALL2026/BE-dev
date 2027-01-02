import { INSTALLATION, INSTALLATION_OPTIONS } from '../../src/cli/seed/fixture/shared-demo-v5/installation';
import { InstallationApi } from '../../src/modules/installation/public/installation.api';
import { EmployeeRepo } from '../../src/modules/organization/employee/employee.repo';
import type { INestApplicationContext } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { AddressInfo, Server } from 'node:net';
import type { SeedCommandArguments } from '../../src/cli/seed/seed.arguments';
import { runSeed, type DemoRunOutcome } from '../../src/cli/seed/seed-run';
import { DemoAccountsApi } from '../../src/modules/installation/public/demo-accounts.api';
import { LocalDemoStockIdleTaskApi } from '../../src/modules/budgets/public/local-demo-stock-idle-task.api';
import { LocalDemoInvoiceTaskApi } from '../../src/modules/requests/public/local-demo-invoice-task.api';
import { LocalDemoAllowlistApi } from '../../src/modules/usage/public/local-demo-allowlist.api';
import { LocalDemoCollectorApi } from '../../src/modules/devices/public/local-demo-collector.api';
import { SeedStorage } from './flows/seed-storage';
import { seedSweeperOverrides } from './seed-sweeper-overrides';
import { createHttpTestApp, HttpTestApp, SEED_PASSWORD } from './http-test-app';

export function seedCalendarHarness(instant: string) {
  const seedStorage = new SeedStorage();
  let ctx: HttpTestApp;
  let demo: INestApplicationContext;
  let baseUrl: string;
  const secrets = { superAdminPassword: SEED_PASSWORD, demoAccountPassword: 'a demo password for the tests' };
  const at = (value: string) => jest.setSystemTime(new Date(value));

  const run = (mode: 'plan' | 'apply') =>
    runSeed({
      args: {
        mode,
        fixture: 'shared-demo-v5',
        apiUrl: baseUrl,
        operator: 'TEST-CALENDAR',
        environment: 'LOCAL_TEST',
        json: false,
        allowBootstrap: false,
        secretsStdin: true,
      } satisfies SeedCommandArguments,
      history: false,
      secrets,
      accounts: demo.get(DemoAccountsApi),
      stockTasks: demo.get(LocalDemoStockIdleTaskApi),
      invoiceTasks: demo.get(LocalDemoInvoiceTaskApi),
      allowlistSeed: demo.get(LocalDemoAllowlistApi),
      collectorSeed: demo.get(LocalDemoCollectorApi),
    });
  const refusalOf = (outcome: DemoRunOutcome): string => ('refused' in outcome ? outcome.refused : 'not refused');

  async function start(): Promise<void> {
    jest.useFakeTimers({
      doNotFake: [
        'hrtime',
        'nextTick',
        'performance',
        'queueMicrotask',
        'requestAnimationFrame',
        'cancelAnimationFrame',
        'requestIdleCallback',
        'cancelIdleCallback',
        'setImmediate',
        'clearImmediate',
        'setInterval',
        'clearInterval',
        'setTimeout',
        'clearTimeout',
      ],
      now: new Date(instant),
    });
    await seedStorage.start();
    ctx = await createHttpTestApp({
      providerOverrides: [...seedSweeperOverrides, seedStorage.override],
      env: { AI_ANALYSIS_LOOP_ENABLED: '1' },
    });
    jest
      .spyOn(ctx.app.get(EmployeeRepo, { strict: false }), 'databaseNow')
      .mockImplementation(() => Promise.resolve(new Date()));
    const install = await NestFactory.createApplicationContext(
      (await import('../../src/modules/installation/installation.module')).InstallationModule,
      { logger: false },
    );
    try {
      await install
        .get(InstallationApi)
        .install(
          { ...INSTALLATION, environment: 'LOCAL_TEST', operatorReference: 'TEST-SEED' },
          SEED_PASSWORD,
          INSTALLATION_OPTIONS,
        );
    } finally {
      await install.close();
    }
    baseUrl = `http://127.0.0.1:${((ctx.app.getHttpServer() as unknown as Server).address() as AddressInfo).port}`;
    const { SeedGraphModule } = await import('../../src/cli/seed/seed-graph.module');
    demo = await NestFactory.createApplicationContext(SeedGraphModule, { logger: false });
  }
  async function close(): Promise<void> {
    await demo?.close();
    await ctx?.close();
    await seedStorage.stop();
    jest.restoreAllMocks();
    jest.useRealTimers();
  }

  return {
    start,
    close,
    run,
    at,
    refusalOf,
    get ctx() {
      return ctx;
    },
  };
}
