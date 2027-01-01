import type { AddressInfo, Server } from 'node:net';
import type { INestApplicationContext } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DemoApiClient } from '../../../src/cli/seed/demo-api-client';
import { SHARED_DEMO_V5 } from '../../../src/cli/seed/fixture/shared-demo-v5';
import { INSTALLATION, INSTALLATION_OPTIONS } from '../../../src/cli/seed/fixture/shared-demo-v5/installation';
import { runSeed } from '../../../src/cli/seed/seed-run';
import { businessDateAt } from '../../../src/core/business-date';
import { LocalDemoStockIdleTaskApi } from '../../../src/modules/budgets/public/local-demo-stock-idle-task.api';
import { LocalDemoCollectorApi } from '../../../src/modules/devices/public/local-demo-collector.api';
import { DemoAccountsApi } from '../../../src/modules/installation/public/demo-accounts.api';
import { InstallationApi } from '../../../src/modules/installation/public/installation.api';
import { LocalDemoInvoiceTaskApi } from '../../../src/modules/requests/public/local-demo-invoice-task.api';
import { LocalDemoAllowlistApi } from '../../../src/modules/usage/public/local-demo-allowlist.api';
import { SeedStorage } from '../../support/flows/seed-storage';
import { createHttpTestApp, SEED_PASSWORD, type HttpTestApp } from '../../support/http-test-app';

describe('VD-26: emergency accounts in the demo seed and its rerun', () => {
  const storage = new SeedStorage();
  const demoPassword = 'a demo password for the tests';
  let ctx: HttpTestApp;
  let demo: INestApplicationContext;
  let apiUrl: string;

  beforeAll(async () => {
    await storage.start();
    ctx = await createHttpTestApp({
      providerOverrides: [storage.override],
      env: { AI_ANALYSIS_LOOP_ENABLED: '1' },
    });
    const { InstallationModule } = await import('../../../src/modules/installation/installation.module');
    const installation = await NestFactory.createApplicationContext(InstallationModule, { logger: false });
    try {
      await installation
        .get(InstallationApi)
        .install(
          { ...INSTALLATION, environment: 'LOCAL_TEST', operatorReference: 'TEST-SEED-EMERGENCY' },
          SEED_PASSWORD,
          INSTALLATION_OPTIONS,
        );
    } finally {
      await installation.close();
    }
    apiUrl = `http://127.0.0.1:${((ctx.app.getHttpServer() as unknown as Server).address() as AddressInfo).port}`;
    const { SeedGraphModule } = await import('../../../src/cli/seed/seed-graph.module');
    demo = await NestFactory.createApplicationContext(SeedGraphModule, { logger: false });
  }, 300000);

  afterAll(async () => {
    await demo?.close();
    await ctx?.close();
    await storage.stop();
  });

  async function apply() {
    const outcome = await runSeed({
      args: {
        mode: 'apply',
        fixture: SHARED_DEMO_V5.id,
        apiUrl,
        operator: 'TEST-SEED-EMERGENCY',
        environment: 'LOCAL_TEST',
        json: false,
        allowBootstrap: false,
        secretsStdin: true,
      },
      history: false,
      secrets: { superAdminPassword: SEED_PASSWORD, demoAccountPassword: demoPassword },
      accounts: demo.get(DemoAccountsApi),
      stockTasks: demo.get(LocalDemoStockIdleTaskApi),
      invoiceTasks: demo.get(LocalDemoInvoiceTaskApi),
      allowlistSeed: demo.get(LocalDemoAllowlistApi),
      collectorSeed: demo.get(LocalDemoCollectorApi),
    });
    if ('refused' in outcome) throw new Error(outcome.refused);
    return outcome.report;
  }

  const seedRows = async () =>
    (
      await ctx.sql.query<{ workspaces: string; intervals: string; requests: string; rights: string }>(
        `SELECT (SELECT count(*) FROM workspaces) AS workspaces,
       (SELECT count(*) FROM workspace_emergency_seats) AS intervals,
       (SELECT count(*) FROM access_requests) AS requests,
       (SELECT count(*) FROM license_assignments) AS rights`,
      )
    ).rows;

  it('reserves one seat on Google Workspace, records an unselected Canva account and adds nothing on continue', async () => {
    const first = await apply();
    expect(first.steps.filter(({ status }) => status !== 'done' && status !== 'present')).toEqual([]);
    expect(first.exitCode).toBe(0);

    const { rows: requests } = await ctx.sql.query<{
      key: string;
      state: string;
      department: string;
      end_date: string | null;
      term_until_year_end: boolean;
    }>(`SELECT substring(r.business_reason from '^\\[W8-(R[0-9]+)\\]') AS key,
       r.state, d.code AS department, a.expected_end_date::text AS end_date, r.term_until_year_end
       FROM access_requests r JOIN departments d ON d.id = r.department_id
       LEFT JOIN provisioning_tasks t ON t.request_id = r.id AND t.kind = 'GRANT'
       LEFT JOIN license_assignments a ON a.id = t.assignment_id
       WHERE r.business_reason ~ '^\\[W8-(R07|R08|R09|R58|R59)\\]' ORDER BY key`);
    const today = businessDateAt(new Date(), 'Asia/Ho_Chi_Minh');
    const yearEnd = `${today.slice(0, 4)}-12-31`;
    expect(requests.slice(0, 3).map(({ key, state, department }) => ({ key, state, department }))).toEqual(
      ['R07', 'R08', 'R09'].map((key) => ({ key, state: 'WAITING_CONTROLLED', department: 'HCN' })),
    );
    expect(requests.slice(3)).toEqual(
      ['R58', 'R59'].map((key) => ({
        key,
        state: 'COMPLETED',
        department: 'ITO',
        end_date: yearEnd,
        term_until_year_end: true,
      })),
    );
    const { rows: roles } = await ctx.sql
      .query(`SELECT g.role FROM role_grants g JOIN app_users u ON u.id = g.app_user_id
       JOIN employees e ON e.id = u.employee_id WHERE e.employee_code = 'NV-ITOH' AND g.revoked_at IS NULL`);
    expect(roles).toEqual([{ role: 'MANAGER' }]);

    const {
      rows: [google],
    } = await ctx.sql.query<{ workspace_id: string; subscription_id: string; subscription_line_id: string }>(
      `SELECT workspace_id, subscription_id, subscription_line_id FROM workspace_emergency_seats WHERE valid_until IS NULL`,
    );
    const {
      rows: [canva],
    } = await ctx.sql.query<{ id: string }>(
      `SELECT id FROM workspaces WHERE emergency_identity = 'emergency-canva-teams@saoviet.example'`,
    );
    const api = new DemoApiClient(`${apiUrl}/api/v1`);
    const admin = 'rang.mai@saoviet.example';
    await api.signIn(admin, demoPassword);
    expect(await api.call(admin, 'GET', `/workspaces/${google.workspace_id}`)).toMatchObject({
      emergencyAccount: {
        identity: 'emergency-gws-business-standard@saoviet.example',
        seatState: 'OCCUPYING',
        subscriptionLine: { id: google.subscription_line_id, planName: 'Business Standard' },
      },
    });
    expect(await api.call(admin, 'GET', `/workspaces/${canva.id}`)).toMatchObject({
      emergencyAccount: { seatState: 'LINE_NOT_CHOSEN', subscriptionLine: null },
    });
    expect(await api.call(admin, 'GET', `/subscriptions/${google.subscription_id}`)).toMatchObject({
      lines: [{ id: google.subscription_line_id, seatsToday: 10, assignedToday: 7, freeToday: 3 }],
    });
    const { rows: rights } = await ctx.sql.query<{ employee_code: string }>(
      `SELECT e.employee_code FROM license_assignments a JOIN employees e ON e.id = a.employee_id
       JOIN workspace_emergency_seats s ON s.subscription_id = a.subscription_id AND s.plan_id = a.plan_id
       WHERE s.subscription_line_id = $1 AND a.valid_from <= $2::date
         AND (a.valid_until IS NULL OR a.valid_until > $2::date)
         AND a.failed_at IS NULL AND a.cancelled_at IS NULL ORDER BY e.employee_code`,
      [google.subscription_line_id, today],
    );
    expect(rights.map(({ employee_code }) => employee_code)).toEqual([
      'NV-ENG1',
      'NV-ENG2',
      'NV-ENG6',
      'NV-ITA1',
      'NV-ITA2',
      'NV-ITOH',
    ]);

    const before = await seedRows();
    expect(before).toEqual([expect.objectContaining({ intervals: '1' })]);
    const again = await apply();
    expect(again.steps.filter(({ status }) => status !== 'present')).toEqual([]);
    expect(again.exitCode).toBe(2);
    expect(await seedRows()).toEqual(before);
  }, 600000);
});
