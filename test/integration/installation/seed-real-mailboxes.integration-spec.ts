import type { INestApplicationContext } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { AddressInfo, Server } from 'node:net';
import { INSTALLATION_OPTIONS, installationWith } from '../../../src/cli/seed/fixture/shared-demo-v5/installation';
import type { SeedCommandArguments } from '../../../src/cli/seed/seed.arguments';
import { runSeed, type DemoRunOutcome } from '../../../src/cli/seed/seed-run';
import { LocalDemoStockIdleTaskApi } from '../../../src/modules/budgets/public/local-demo-stock-idle-task.api';
import { LocalDemoCollectorApi } from '../../../src/modules/devices/public/local-demo-collector.api';
import { DemoAccountsApi } from '../../../src/modules/installation/public/demo-accounts.api';
import { InstallationApi } from '../../../src/modules/installation/public/installation.api';
import { LocalDemoInvoiceTaskApi } from '../../../src/modules/requests/public/local-demo-invoice-task.api';
import { LocalDemoAllowlistApi } from '../../../src/modules/usage/public/local-demo-allowlist.api';
import { SeedStorage } from '../../support/flows/seed-storage';
import { createHttpTestApp, type HttpTestApp, SEED_PASSWORD } from '../../support/http-test-app';
import { seedSweeperOverrides } from '../../support/seed-sweeper-overrides';
import { EXPECTED_GHOST_RECOMMENDATIONS } from '../../support/seed-year-start';

const MAILBOX_ENV = {
  SEED_DEMO_FINANCE_EMAIL: 'finance.real@mailboxes.example',
  SEED_DEMO_IT_EMAIL: 'it.real@mailboxes.example',
  SEED_DEMO_SPENDING_APPROVER_EMAIL: 'approver.real@mailboxes.example',
  SEED_DEMO_SUPER_ADMIN_EMAIL: 'superadmin.real@mailboxes.example',
} as const;

type MailboxEnvKey = keyof typeof MAILBOX_ENV;

describe('ops:seed with four distinct real mailboxes (A6, VD-7A4)', () => {
  const secrets = { superAdminPassword: SEED_PASSWORD, demoAccountPassword: 'a demo password for the tests' };
  const seedStorage = new SeedStorage();
  const savedEnv = new Map<MailboxEnvKey, string | undefined>();
  let ctx: HttpTestApp;
  let demo: INestApplicationContext;
  let baseUrl: string;

  const args = (): SeedCommandArguments => ({
    mode: 'apply',
    fixture: 'shared-demo-v5',
    apiUrl: baseUrl,
    operator: 'TEST-VD7A4',
    environment: 'LOCAL_TEST',
    json: false,
    allowBootstrap: true,
    secretsStdin: true,
    superAdminEmail: MAILBOX_ENV.SEED_DEMO_SUPER_ADMIN_EMAIL,
  });

  const bootstrap = async (): Promise<void> => {
    const { InstallationModule } = await import('../../../src/modules/installation/installation.module');
    const install = await NestFactory.createApplicationContext(InstallationModule, { logger: false });
    try {
      await install.get(InstallationApi).install(
        {
          ...installationWith(MAILBOX_ENV.SEED_DEMO_SUPER_ADMIN_EMAIL),
          environment: 'LOCAL_TEST',
          operatorReference: 'TEST-VD7A4',
        },
        SEED_PASSWORD,
        INSTALLATION_OPTIONS,
      );
    } finally {
      await install.close();
    }
  };

  const run = (): Promise<DemoRunOutcome> =>
    runSeed({
      args: args(),
      secrets,
      accounts: demo.get(DemoAccountsApi),
      history: false,
      stockTasks: demo.get(LocalDemoStockIdleTaskApi),
      invoiceTasks: demo.get(LocalDemoInvoiceTaskApi),
      allowlistSeed: demo.get(LocalDemoAllowlistApi),
      collectorSeed: demo.get(LocalDemoCollectorApi),
      bootstrap,
    });

  const reportOf = (outcome: DemoRunOutcome) => {
    if ('refused' in outcome) throw new Error(`refused: ${outcome.refused}`);
    return outcome.report;
  };

  beforeAll(async () => {
    for (const [key, value] of Object.entries(MAILBOX_ENV) as [MailboxEnvKey, string][]) {
      savedEnv.set(key, process.env[key]);
      process.env[key] = value;
    }
    await seedStorage.start();
    const outboxKeyId = 'test';
    const outboxKey = Buffer.alloc(32, 0x5a).toString('base64');
    ctx = await createHttpTestApp({
      providerOverrides: [...seedSweeperOverrides, seedStorage.override],
      env: { AI_ANALYSIS_LOOP_ENABLED: '1', OUTBOX_PAYLOAD_KEY_ID: outboxKeyId, OUTBOX_PAYLOAD_KEY: outboxKey },
    });
    baseUrl = `http://127.0.0.1:${((ctx.app.getHttpServer() as unknown as Server).address() as AddressInfo).port}`;

    const prevKeyId = process.env.OUTBOX_PAYLOAD_KEY_ID;
    const prevKey = process.env.OUTBOX_PAYLOAD_KEY;
    process.env.OUTBOX_PAYLOAD_KEY_ID = outboxKeyId;
    process.env.OUTBOX_PAYLOAD_KEY = outboxKey;
    try {
      const { SeedGraphModule } = await import('../../../src/cli/seed/seed-graph.module');
      demo = await NestFactory.createApplicationContext(SeedGraphModule, { logger: false });
    } finally {
      if (prevKeyId === undefined) delete process.env.OUTBOX_PAYLOAD_KEY_ID;
      else process.env.OUTBOX_PAYLOAD_KEY_ID = prevKeyId;
      if (prevKey === undefined) delete process.env.OUTBOX_PAYLOAD_KEY;
      else process.env.OUTBOX_PAYLOAD_KEY = prevKey;
    }
  }, 300_000);

  afterAll(async () => {
    for (const [key, prev] of savedEnv) {
      if (prev === undefined) delete process.env[key];
      else process.env[key] = prev;
    }
    await demo?.close();
    await ctx?.close();
    await seedStorage.stop();
  });

  it('VD-7A4: seeds from an empty DB (exit 0), reruns cleanly (exit 2), keeps 1 OPEN UNMATCHED_IDENTITY and exact ghostRecommendations', async () => {
    const first = reportOf(await run());
    expect(first.steps.filter((s) => s.status !== 'done' && s.status !== 'present')).toEqual([]);
    expect(first.exitCode).toBe(0);

    const second = reportOf(await run());
    expect(second.steps.filter((s) => s.status !== 'present')).toEqual([]);
    expect(second.exitCode).toBe(2);

    const { rows: appliedEmails } = await ctx.sql.query<{ email: string }>(
      `SELECT normalized_login_email AS email FROM app_users WHERE normalized_login_email = ANY($1::text[]) ORDER BY 1`,
      [Object.values(MAILBOX_ENV)],
    );
    expect(appliedEmails.map((row) => row.email)).toEqual(Object.values(MAILBOX_ENV).slice().sort());

    const { rows: unmatched } = await ctx.sql.query<{ n: string }>(
      `SELECT count(*) AS n FROM vendor_account_discrepancies WHERE source = 'UNMATCHED_IDENTITY' AND state = 'OPEN'`,
    );
    expect(Number(unmatched[0].n)).toBe(1);

    const { rows: recs } = await ctx.sql.query<{ k: string; n: string }>(
      `SELECT "group"::text || ':' || state::text AS k, count(*) AS n FROM ghost_seat_recommendations GROUP BY 1`,
    );
    expect(Object.fromEntries(recs.map((row) => [row.k, Number(row.n)]))).toEqual(EXPECTED_GHOST_RECOMMENDATIONS);
  }, 600_000);
});
