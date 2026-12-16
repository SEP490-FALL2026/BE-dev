import { INSTALLATION, INSTALLATION_OPTIONS } from '../../../src/cli/seed/fixture/shared-demo-v5/installation';
import { InstallationApi } from '../../../src/modules/installation/public/installation.api';
import { EmployeeRepo } from '../../../src/modules/organization/employee/employee.repo';
import type { INestApplicationContext } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { AddressInfo, Server } from 'node:net';
import type { SeedCommandArguments } from '../../../src/cli/seed/seed.arguments';
import { runSeed, type DemoRunOutcome } from '../../../src/cli/seed/seed-run';
import { SHARED_DEMO_V5 } from '../../../src/cli/seed/fixture/shared-demo-v5';
import { DemoAccountsApi } from '../../../src/modules/installation/public/demo-accounts.api';
import { LocalDemoStockIdleTaskApi } from '../../../src/modules/budgets/public/local-demo-stock-idle-task.api';
import { LocalDemoInvoiceTaskApi } from '../../../src/modules/requests/public/local-demo-invoice-task.api';
import { LocalDemoAllowlistApi } from '../../../src/modules/usage/public/local-demo-allowlist.api';
import { LocalDemoCollectorApi } from '../../../src/modules/devices/public/local-demo-collector.api';
import { CycleDeadlineSweeper } from '../../../src/modules/budgets/cycle/cycle-deadline.job';
import { BudgetReviewSweeper } from '../../../src/modules/budgets/review/budget-review.job';
import { SeatMonthSweeper } from '../../../src/modules/budgets/seat-month/seat-month.job';
import { DeviceReturnOverdueSweeper } from '../../../src/modules/devices/return-task/device-return-task.job';
import { ItCoverageSweeper } from '../../../src/modules/identity-access/it-coverage/it-coverage.job';
import { ProfilePurgeSweeper } from '../../../src/modules/identity-access/profile/profile-purge.job';
import { ExpiryRenewalWindowSweeper } from '../../../src/modules/licensing/expiry/expiry-renewal-window.job';
import { GhostSeatRevocationOverdueJob } from '../../../src/modules/licensing/provisioning/revocation-due/ghost-seat-revocation-overdue.job';
import { UsageRulesSweeper } from '../../../src/modules/optimization/usage-rules/usage-rules.job';
import { DepartureClosureSweeper } from '../../../src/modules/personnel/departure-closure/departure-closure.job';
import { BlockMomentSweeper } from '../../../src/modules/personnel/departure-deadline/block-moment.job';
import { RevocationOverdueSweeper } from '../../../src/modules/personnel/departure-deadline/revocation-overdue.job';
import { TransferEffectSweeper } from '../../../src/modules/personnel/transfer-effect/transfer-effect.job';
import { InvoiceTaskJob } from '../../../src/modules/requests/invoice-task/invoice-task.job';
import { PurchaseInvoiceConfirmOverdueJob } from '../../../src/modules/requests/purchase-invoice/confirm-due/purchase-invoice-confirm-overdue.job';
import { CollectorRetentionSweeper } from '../../../src/modules/usage/collector-retention/collector-retention.job';
import { VendorAccountEvidenceSweeper } from '../../../src/modules/usage/vendor-account-review/vendor-account-evidence-retention.job';
import { SeedStorage } from '../../support/flows/seed-storage';
import { SWEEPER_OVERRIDES } from '../../support/flows/flow-template';
import { createHttpTestApp, HttpTestApp, SEED_PASSWORD } from '../../support/http-test-app';
import { R52_STATES, requestStatesWithoutR52, SHARED_DEMO_V5_REQUEST_STATES } from '../../support/seed-demo-v5-states';

/** Keep scheduled business passes out of the seed snapshots, including jobs added after the flow template. */
const seedSweeperOverrides = [
  ...SWEEPER_OVERRIDES,
  ...[
    CycleDeadlineSweeper,
    BudgetReviewSweeper,
    SeatMonthSweeper,
    DeviceReturnOverdueSweeper,
    ItCoverageSweeper,
    ProfilePurgeSweeper,
    ExpiryRenewalWindowSweeper,
    GhostSeatRevocationOverdueJob,
    UsageRulesSweeper,
    DepartureClosureSweeper,
    BlockMomentSweeper,
    RevocationOverdueSweeper,
    TransferEffectSweeper,
    InvoiceTaskJob,
    PurchaseInvoiceConfirmOverdueJob,
    CollectorRetentionSweeper,
    VendorAccountEvidenceSweeper,
  ].map((token) => ({ token, useValue: {} })),
];

/**
 * `pnpm ops:seed` at the edges of the year, on a controlled clock: only `Date` is faked (the API and the command
 * share this process, so both read the same business day); timers stay real so the database driver and the HTTP stack
 * work as usual. The database keeps its own clock, which no rule of the scenarios reads.
 */
describe('ops:seed at the edges of the year (integration, real API and PostgreSQL, controlled date)', () => {
  // The bytes the seed puts at upload links land in the storage the application reads (BM-10, files of a version).
  const seedStorage = new SeedStorage();
  let ctx: HttpTestApp;
  let demo: INestApplicationContext;
  let baseUrl: string;
  const secrets = { superAdminPassword: SEED_PASSWORD, demoAccountPassword: 'a demo password for the tests' };
  const at = (instant: string) => jest.setSystemTime(new Date(instant));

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
      secrets,
      accounts: demo.get(DemoAccountsApi),
      stockTasks: demo.get(LocalDemoStockIdleTaskApi),
      invoiceTasks: demo.get(LocalDemoInvoiceTaskApi),
      allowlistSeed: demo.get(LocalDemoAllowlistApi),
      collectorSeed: demo.get(LocalDemoCollectorApi),
    });
  const refusalOf = (outcome: DemoRunOutcome): string => ('refused' in outcome ? outcome.refused : 'not refused');

  async function businessRows(): Promise<Record<string, number>> {
    const { rows } = await ctx.sql.query<{ table_name: string }>(
      `SELECT table_name FROM information_schema.tables
        WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
          AND table_name NOT IN ('_prisma_migrations', 'auth_sessions', 'refresh_tokens', 'login_throttles', 'audit_events')`,
    );
    const counts: Record<string, number> = {};
    for (const { table_name: table } of rows) {
      counts[table] = Number((await ctx.sql.query<{ n: string }>(`SELECT count(*) AS n FROM "${table}"`)).rows[0].n);
    }
    return counts;
  }

  async function requestStates(): Promise<Record<string, string>> {
    const { rows } = await ctx.sql.query<{ marker: string; state: string }>(
      `SELECT substring(coalesce(p.purpose, r.business_reason) from '^\\[W8-([RG][0-9]+)\\]') AS marker, r.state::text AS state
         FROM access_requests r LEFT JOIN access_request_proposals p ON p.request_id = r.id
        WHERE r.state <> 'DRAFT' AND coalesce(p.purpose, r.business_reason) ~ '^\\[W8-[RG][0-9]'`,
    );
    return Object.fromEntries(rows.map((row) => [row.marker, row.state]));
  }

  beforeAll(async () => {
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
      now: new Date('2026-12-01T03:00:00Z'),
    });
    await seedStorage.start();
    ctx = await createHttpTestApp({
      providerOverrides: [...seedSweeperOverrides, seedStorage.override],
      // The seed asks for readings of invoices and waits for the cards of the analysis: the worker of the AI work runs.
      env: { AI_ANALYSIS_LOOP_ENABLED: '1' },
    });
    jest
      .spyOn(ctx.app.get(EmployeeRepo, { strict: false }), 'databaseNow')
      .mockImplementation(() => Promise.resolve(new Date()));
    const install = await NestFactory.createApplicationContext(
      (await import('../../../src/modules/installation/installation.module')).InstallationModule,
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
    const { SeedGraphModule } = await import('../../../src/cli/seed/seed-graph.module');
    demo = await NestFactory.createApplicationContext(SeedGraphModule, { logger: false });
  }, 300000);

  afterAll(async () => {
    await demo?.close();
    await ctx?.close();
    await seedStorage.stop();
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('lets plan read December without changing business rows', async () => {
    at('2026-12-01T03:00:00Z');
    const before = await businessRows();
    expect(refusalOf(await run('plan'))).toBe('not refused');
    expect(await businessRows()).toEqual(before);
  }, 300000);

  it('applies in December with next-year budgets and every scenario reaches its state', async () => {
    at('2026-12-01T03:00:00Z');
    const outcome = await run('apply');

    expect(refusalOf(outcome)).toBe('not refused');
    const budgets = await ctx.sql.query<{ year: number; n: number }>(
      'SELECT year, count(*)::int AS n FROM budget_versions GROUP BY year ORDER BY year',
    );
    // Shared demo v6: every department with a Cost Center holds an approved version of 2026 and a next-year (2027) version across DRAFT/SENT/CHANGES_REQUESTED.
    expect(budgets.rows).toEqual([
      { year: 2026, n: SHARED_DEMO_V5.budgets.length },
      { year: 2027, n: SHARED_DEMO_V5.nextYear.length },
    ]);
    // The seed opened the two cycles and locked for good both (the deadline moved to the day before the seed, so Finance can send a version the same day); there is no third.
    const cycles = await ctx.sql.query<{ year: number; opened: boolean; deadline: string }>(
      `SELECT year, opened_at IS NOT NULL AS opened, to_char(submission_deadline, 'YYYY-MM-DD') AS deadline
         FROM budget_cycles ORDER BY year`,
    );
    expect(cycles.rows).toEqual([
      { year: 2026, opened: true, deadline: '2026-11-30' },
      { year: 2027, opened: true, deadline: '2026-11-30' },
    ]);

    // The Requests of the person who leaves suddenly (R48 to R50) are closed by IT in the second moment of the seed.
    const states = requestStatesWithoutR52(await requestStates());
    expect(states.rest).toEqual(SHARED_DEMO_V5_REQUEST_STATES);
    expect(R52_STATES).toContain(states.r52);
  }, 600000);

  it('runs again after midnight (the next business day): nothing to change, exit 2, nothing written (PLAN §2 item 9)', async () => {
    // The first apply was at 10:00 on 01/12 (Ho Chi Minh); this one is 17:00 on 01/12 UTC = 00:00 on 02/12 there, the first minute of the next business day.
    at('2026-12-01T17:00:00Z');
    const before = await businessRows();
    const outcome = await run('apply');

    expect(refusalOf(outcome)).toBe('not refused');
    const report = 'refused' in outcome ? null : outcome.report;
    expect({
      exitCode: report?.exitCode,
      notPresent: report?.steps.filter((step) => step.status !== 'present'),
    }).toEqual({ exitCode: 2, notPresent: [] });
    expect(await businessRows()).toEqual(before);
    const states = requestStatesWithoutR52(await requestStates());
    expect(states.rest).toEqual(SHARED_DEMO_V5_REQUEST_STATES);
    expect(R52_STATES).toContain(states.r52);
  }, 600000);

  it('refuses plan and apply once the year has turned, writing nothing', async () => {
    at('2027-01-04T03:00:00Z');
    const before = await businessRows();

    for (const mode of ['plan', 'apply'] as const) {
      expect(refusalOf(await run(mode))).toMatch(/applied in 2026.*this is 2027/);
    }
    expect(await businessRows()).toEqual(before);
  }, 300000);
});
