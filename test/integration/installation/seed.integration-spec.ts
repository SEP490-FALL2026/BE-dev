import { INSTALLATION, INSTALLATION_OPTIONS } from '../../../src/cli/seed/fixture/shared-demo-v5/installation';
import { InstallationApi } from '../../../src/modules/installation/public/installation.api';
import type { INestApplicationContext } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { AddressInfo, Server } from 'node:net';
import request from 'supertest';
import type { SeedCommandArguments } from '../../../src/cli/seed/seed.arguments';
import { runSeed, type DemoRunOutcome } from '../../../src/cli/seed/seed-run';
import type { FetchLike } from '../../../src/cli/seed/demo-api-client';
import { SHARED_DEMO_V5 } from '../../../src/cli/seed/fixture/shared-demo-v5';
import { DemoAccountsApi } from '../../../src/modules/installation/public/demo-accounts.api';
import { LocalDemoStockIdleTaskApi } from '../../../src/modules/budgets/public/local-demo-stock-idle-task.api';
import { LocalDemoInvoiceTaskApi } from '../../../src/modules/requests/public/local-demo-invoice-task.api';
import { LocalDemoAllowlistApi } from '../../../src/modules/usage/public/local-demo-allowlist.api';
import { LocalDemoCollectorApi } from '../../../src/modules/devices/public/local-demo-collector.api';
import { OrganizationReadApi } from '../../../src/modules/organization/public/organization-read.api';
import { seedSweeperOverrides } from '../../support/seed-sweeper-overrides';
import { SeedStorage } from '../../support/flows/seed-storage';
import { createHttpTestApp, HttpTestApp, SEED_PASSWORD } from '../../support/http-test-app';
import { R52_STATES, requestStatesWithoutR52, SHARED_DEMO_V5_REQUEST_STATES } from '../../support/seed-demo-v5-states';

/**
 * `pnpm ops:seed` against a real installation: the whole application listens on a disposable PostgreSQL, the
 * command talks to it over HTTP as it does on the VPS, and writes its demo accounts through its own Nest graph on the same
 * database. Proves what a mock cannot: every record passes the real routes as the role they name, the requests reach their
 * states, a rerun writes nothing twice, a run stopped half-way goes on, and a plan writes no record of the dataset.
 */
describe('ops:seed (integration, real API and PostgreSQL)', () => {
  // The bytes the seed puts at upload links land in the storage the application reads (BM-10, files of a version).
  const seedStorage = new SeedStorage();
  let ctx: HttpTestApp;
  let demo: INestApplicationContext;
  let baseUrl: string;
  const demoAccounts = SHARED_DEMO_V5.people.filter((person) => person.account !== null).length;
  const secrets = { superAdminPassword: SEED_PASSWORD, demoAccountPassword: 'a demo password for the tests' };

  const args = (mode: 'plan' | 'apply', extra: Partial<SeedCommandArguments> = {}): SeedCommandArguments => ({
    mode,
    fixture: 'shared-demo-v5',
    apiUrl: baseUrl,
    operator: 'TEST-DEMO-1',
    environment: 'LOCAL_TEST',
    json: false,
    allowBootstrap: false,
    secretsStdin: true,
    ...extra,
  });
  const run = (mode: 'plan' | 'apply', options: { args?: Partial<SeedCommandArguments>; fetch?: FetchLike } = {}) =>
    runSeed({
      args: args(mode, options.args),
      secrets,
      accounts: demo.get(DemoAccountsApi),
      history: false,
      stockTasks: demo.get(LocalDemoStockIdleTaskApi),
      invoiceTasks: demo.get(LocalDemoInvoiceTaskApi),
      allowlistSeed: demo.get(LocalDemoAllowlistApi),
      collectorSeed: demo.get(LocalDemoCollectorApi),
      fetch: options.fetch,
    });
  const refusalOf = (outcome: DemoRunOutcome): string => ('refused' in outcome ? outcome.refused : 'not refused');
  const reportOf = (outcome: DemoRunOutcome) => {
    if ('refused' in outcome) throw new Error(`refused: ${outcome.refused}`);
    return outcome.report;
  };

  /** Rows of every table but the ones a sign-in writes (sessions, tokens, throttles and their audit events). */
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

  /** Sessions holding the apply lock of the fixture: an apply that ended, however it ended, leaves none. */
  async function heldAdvisoryLocks(): Promise<number> {
    const { rows } = await ctx.sql.query<{ n: string }>(
      `WITH k AS (SELECT hashtextextended('seed:shared-demo-v5:apply', 0) AS v)
       SELECT count(*) AS n FROM pg_locks, k
        WHERE locktype = 'advisory' AND granted AND objsubid = 1
          AND database = (SELECT oid FROM pg_database WHERE datname = current_database())
          AND classid::bigint = ((k.v >> 32) & 4294967295) AND objid::bigint = (k.v & 4294967295)`,
    );
    return Number(rows[0].n);
  }

  async function requestStates(): Promise<Record<string, string>> {
    const { rows } = await ctx.sql.query<{ marker: string; state: string }>(
      `SELECT substring(r.business_reason from '^\\[W8-([RG][0-9]+)\\]') AS marker, r.state::text AS state
         FROM access_requests r
        WHERE r.state <> 'DRAFT' AND r.business_reason ~ '^\\[W8-[RG][0-9]'`,
    );
    return Object.fromEntries(rows.map((row) => [row.marker, row.state]));
  }

  beforeAll(async () => {
    await seedStorage.start();
    ctx = await createHttpTestApp({
      providerOverrides: [...seedSweeperOverrides, seedStorage.override],
      // The seed asks for readings of invoices and waits for the cards of the analysis: the worker of the AI work runs.
      env: { AI_ANALYSIS_LOOP_ENABLED: '1' },
    });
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
  });

  it('refuses another organization, a wrong Super Admin password, an unknown fixture or an unreachable API, writing nothing', async () => {
    const before = await businessRows();
    await ctx.sql.query("UPDATE organizations SET name = 'Other Co'");
    expect(refusalOf(await run('apply'))).toContain('wrong database');
    await ctx.sql.query('UPDATE organizations SET name = $1', [INSTALLATION.organizationName]);
    const wrongPassword = await runSeed({
      args: args('apply'),
      secrets: { ...secrets, superAdminPassword: 'not the super admin password' },
      accounts: demo.get(DemoAccountsApi),
      history: false,
      stockTasks: demo.get(LocalDemoStockIdleTaskApi),
    });
    expect(refusalOf(wrongPassword)).toContain('refused the Super Admin password');
    expect(refusalOf(await run('apply', { args: { fixture: 'shared-demo-v9' } }))).toContain('Unknown fixture');
    expect(refusalOf(await run('apply', { args: { apiUrl: 'http://127.0.0.1:9' } }))).toContain('cannot be reached');
    expect(await businessRows()).toEqual(before);
  }, 120000);

  it('plans on the bare installation without writing any record of the dataset', async () => {
    const before = await businessRows();
    const report = reportOf(await run('plan'));

    expect(report.exitCode).toBe(0);
    expect(report.steps.find((step) => step.key === 'org.departments')).toMatchObject({ status: 'planned' });
    expect(report.steps.find((step) => step.key === 'requests.R01')).toMatchObject({ status: 'waiting' });
    expect(await businessRows()).toEqual(before);
  }, 120000);

  it('refuses a second apply while another holds the lock of the fixture, writing nothing and leaving no lock', async () => {
    const before = await businessRows();
    const other = await demo.get(DemoAccountsApi).holdApplyLock('shared-demo-v5');
    expect(other).not.toBeNull();
    try {
      expect(await heldAdvisoryLocks()).toBe(1);
      expect(refusalOf(await run('apply'))).toContain('Another apply of this fixture is running');
    } finally {
      await other?.release();
    }

    expect(await businessRows()).toEqual(before);
    expect(await heldAdvisoryLocks()).toBe(0);
  }, 120000);

  it('stops when the API becomes unreachable half-way, then a second apply goes on to every scenario state', async () => {
    const flaky: FetchLike = (url, init) => {
      if (init.method === 'PATCH' && new URL(url).pathname.includes('/departments/'))
        return Promise.reject(new TypeError('fetch failed'));
      return fetch(url, init);
    };
    const stopped = reportOf(await run('apply', { fetch: flaky }));
    expect(stopped.exitCode).toBe(1);
    expect(stopped.steps.at(-1)).toMatchObject({ status: 'failed' });
    expect(stopped.steps.find((step) => step.key === 'org.accounts')?.status).toBe('done');
    const prepared = await ctx.sql.query<{ role: string }>(
      `SELECT g.role::text FROM role_grants g JOIN app_users u ON u.id = g.app_user_id
       JOIN employees e ON e.id = u.employee_id WHERE e.employee_code = 'NV-CEO' AND g.revoked_at IS NULL`,
    );
    expect(prepared.rows).toEqual([{ role: 'EMPLOYEE' }]);
    expect(await heldAdvisoryLocks()).toBe(0);

    const resumed = reportOf(await run('apply'));
    expect(resumed.steps.filter((step) => step.status !== 'done' && step.status !== 'present')).toEqual([]);
    expect(resumed.exitCode).toBe(0);
    // The Requests of the person who leaves suddenly (R48 to R50) are closed by IT in the second moment of the seed, not by a sweep.
    const states = requestStatesWithoutR52(await requestStates());
    expect(states.rest).toEqual(SHARED_DEMO_V5_REQUEST_STATES);
    expect(R52_STATES).toContain(states.r52);
    // Every department with a Cost Center holds an approved version of this year and a next-year version across DRAFT/SENT/CHANGES_REQUESTED.
    const year = new Date().getFullYear();
    const versions = await ctx.sql.query<{ code: string; year: number; state: string }>(
      `SELECT c.code, v.year, v.state::text AS state FROM budget_versions v JOIN cost_centers c ON c.id = v.cost_center_id
        ORDER BY v.year, c.code`,
    );
    const unitOf = (code: string) => SHARED_DEMO_V5.departments.find((d) => d.code === code)?.costCenter?.code ?? '';
    expect(versions.rows).toEqual([
      ...SHARED_DEMO_V5.budgets
        .map((b) => ({ code: unitOf(b.department), year, state: 'APPROVED' }))
        .sort((a, b) => a.code.localeCompare(b.code)),
      ...SHARED_DEMO_V5.nextYear
        .map((b) => ({ code: unitOf(b.department), year: year + 1, state: b.stage }))
        .sort((a, b) => a.code.localeCompare(b.code)),
    ]);
    const proposals = await ctx.sql.query<{ code: string; state: string }>(
      `SELECT c.code, p.state::text AS state FROM budget_proposals p JOIN cost_centers c ON c.id = p.cost_center_id
        WHERE p.year = $1 AND p.state = 'SUBMITTED' ORDER BY c.code`,
      [year + 1],
    );
    // In shared demo v6, ENG and DES Y+1 versions are already SENT (consuming their BM-10 proposals), while FIN stays DRAFT (BM-10 still SUBMITTED); ITO has no head.
    expect(proposals.rows).toEqual([{ code: unitOf('FIN'), state: 'SUBMITTED' }]);
    // Both cycles are opened (`QĐ-111z`) and locked for good (their deadline has passed, the one of the next year moved to yesterday so Finance can send a version the same day).
    const cycles = await ctx.sql.query<{ year: number; opened: boolean; locked: boolean }>(
      `SELECT year, opened_at IS NOT NULL AS opened,
              submission_deadline < (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS locked
         FROM budget_cycles ORDER BY year`,
    );
    expect(cycles.rows).toEqual([
      { year, opened: true, locked: true },
      { year: year + 1, opened: true, locked: true },
    ]);
    // Heads hold MANAGER as a direct grant and the spending approver holds SPENDING_APPROVER, nothing derived (QĐ-93a).
    const grants = await ctx.sql.query<{ code: string; role: string }>(
      `SELECT e.employee_code AS code, g.role::text AS role FROM role_grants g
         JOIN app_users u ON u.id = g.app_user_id JOIN employees e ON e.id = u.employee_id
        WHERE g.revoked_at IS NULL AND g.role IN ('MANAGER', 'SPENDING_APPROVER') AND e.employee_code LIKE 'NV-%'
        ORDER BY e.employee_code, g.role`,
    );
    expect(grants.rows).toEqual(
      [
        { code: 'NV-CEO', role: 'SPENDING_APPROVER' },
        ...SHARED_DEMO_V5.departments.flatMap((department) =>
          department.head ? [{ code: department.head, role: 'MANAGER' }] : [],
        ),
      ].sort((a, b) => a.code.localeCompare(b.code)),
    );
    const invalid = await ctx.sql.query(
      `SELECT u.id FROM app_users u JOIN employees e ON e.id = u.employee_id
       LEFT JOIN role_grants g ON g.app_user_id = u.id AND g.revoked_at IS NULL
       WHERE e.employee_code LIKE 'NV-%' GROUP BY u.id HAVING count(g.id) <> 1`,
    );
    expect(invalid.rows).toEqual([]);
  }, 600000);

  it('matches the audited one-role account table and keeps the spending approver outside all Request parties', async () => {
    const rows = await ctx.sql.query<{ code: string; role: string }>(
      `SELECT e.employee_code AS code, g.role FROM employees e JOIN app_users u ON u.employee_id = e.id JOIN role_grants g ON g.app_user_id = u.id AND g.revoked_at IS NULL WHERE e.employee_code LIKE 'NV-%' ORDER BY e.employee_code`,
    );
    const wanted = SHARED_DEMO_V5.people
      .filter((person) => person.account)
      .map((person) => ({
        code: person.code,
        role: person.code === SHARED_DEMO_V5.approvalRoles.SPENDING_APPROVER ? 'SPENDING_APPROVER' : person.account,
      }))
      .concat(SHARED_DEMO_V5.accountStates.invited.map((code) => ({ code, role: 'EMPLOYEE' as const })))
      .concat([{ code: 'NV-SA', role: 'SUPER_ADMIN' as const }])
      .sort((a, b) => a.code.localeCompare(b.code));
    expect(rows.rows).toEqual(wanted);
    expect(
      (
        await ctx.sql.query(
          "SELECT r.id FROM access_requests r JOIN employees e ON e.id = r.requester_employee_id WHERE e.employee_code = 'NV-CEO'",
        )
      ).rowCount,
    ).toBe(0);
  });

  it('L #83 seeds the annual subscription, one internal product, and a Plus right for an active account', async () => {
    const annual = await ctx.sql.query(
      `SELECT p.name, s.status, s.billing_cycle, s.commitment_term_months
         FROM subscriptions s JOIN plans p ON p.id = s.plan_id
        WHERE s.commitment_term_months = 12 AND p.name = 'Business (annual)'`,
    );
    expect(annual.rows).toEqual([
      { name: 'Business (annual)', status: 'ACTIVE', billing_cycle: 'ANNUAL', commitment_term_months: 12 },
    ]);
    const internal = await ctx.sql.query(
      `SELECT a.name FROM plans p JOIN applications a ON a.id = p.application_id WHERE p.provisioning_type = 'K5'`,
    );
    expect(internal.rows).toEqual([{ name: 'HR Portal' }]);
    const plus = await ctx.sql.query(
      `SELECT u.normalized_login_email FROM license_assignments la
         JOIN employees e ON e.id = la.employee_id JOIN app_users u ON u.employee_id = e.id
         JOIN plans p ON p.id = la.plan_id JOIN applications a ON a.id = p.application_id
        WHERE e.employee_code = 'NV-ENGH' AND a.name = 'ChatGPT' AND p.name = 'Plus'
          AND la.granted_on IS NOT NULL AND la.valid_until IS NULL
          AND u.status = 'ACTIVE' AND u.activation_state = 'ACTIVATED'`,
    );
    expect(plus.rows).toHaveLength(1);
  });

  it('L #83 materializes the last completed seat month and records charges in multiple departments', async () => {
    const today = await ctx.app.get(OrganizationReadApi).businessToday();
    const billed = await ctx.sql.query<{ departments: number; latest: string; latest_run: string; expected: string }>(
      `SELECT count(DISTINCT department_id)::int AS departments, max(month)::text AS latest,
              (SELECT max(month)::text FROM seat_month_runs WHERE rows > 0) AS latest_run,
              (date_trunc('month', $1::date) - interval '1 month')::date::text AS expected
         FROM seat_month_charges WHERE amount_minor > 0`,
      [today],
    );
    const row = billed.rows[0];
    expect(row.departments).toBeGreaterThanOrEqual(2);
    expect(row.latest).toBe(row.latest_run);
    expect(row.latest).toBe(row.expected);
  });

  it('writes nothing on a rerun (nothing to change), and keeps its accounts hashed and attributed to the operator', async () => {
    const before = await businessRows();
    const again = reportOf(await run('apply'));

    expect(again.exitCode).toBe(2);
    expect(await businessRows()).toEqual(before);
    const accounts = await ctx.sql.query<{ hash: string }>(
      `SELECT c.hash FROM password_credentials c JOIN app_users u ON u.id = c.app_user_id
        WHERE u.normalized_login_email LIKE '%@saoviet.example' AND u.normalized_login_email <> '${INSTALLATION.loginEmail}'`,
    );
    expect(accounts.rows).toHaveLength(demoAccounts);
    expect(
      accounts.rows.every((row) => row.hash.startsWith('$argon2') && !row.hash.includes(secrets.demoAccountPassword)),
    ).toBe(true);
    const audit = await ctx.sql.query<{ n: string }>(
      `SELECT count(*) AS n FROM audit_events WHERE action = 'DEMO_DATASET.ACCOUNT_CREATED' AND operator_reference = $1`,
      ['DEMO_DATASET:shared-demo-v5:TEST-DEMO-1'],
    );
    expect(Number(audit.rows[0].n)).toBe(demoAccounts);
    const doubled = await ctx.sql.query(
      `SELECT business_reason FROM access_requests WHERE business_reason LIKE '[W8-%' GROUP BY business_reason HAVING count(*) > 1`,
    );
    expect(doubled.rows).toEqual([]);
  }, 300000);

  it('reports a record of the dataset changed since as a conflict, and leaves it as it was', async () => {
    // An IT Admin publishes an allowlist with one more tool than the dataset declares (v5 declares no tax profile any more, Owner 02/12/2026, so the
    // allowlist is the record that drifts): the dataset's record no longer matches the fixture.
    const itAdmin = await request(ctx.app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'quan.ly@saoviet.example', password: secrets.demoAccountPassword });
    const itToken = (itAdmin.body as { data: { accessToken: string } }).data.accessToken;
    const entries = await request(ctx.app.getHttpServer())
      .get('/api/v1/collector-allowlist-entries?pageSize=100')
      .set('Authorization', `Bearer ${itToken}`)
      .expect(200);
    const tools = (entries.body as { data: { items: Array<{ key: string; application: { id: string } }> } }).data.items;
    expect(tools.map((tool) => tool.key)).toEqual(['ANTIGRAVITY_CLI', 'CLAUDE_CODE', 'CODEX']);
    const other = await ctx.sql.query<{ id: string }>(`SELECT id FROM applications WHERE name = 'Jira'`);
    await request(ctx.app.getHttpServer())
      .post('/api/v1/collector-allowlist-versions')
      .set('Authorization', `Bearer ${itToken}`)
      .send({
        reason: 'Đổi tay sau seed',
        aiTools: [
          { tool: tools[0].key, applicationId: tools[0].application.id },
          { tool: 'CLAUDE_CODE', applicationId: other.rows[0].id },
        ],
      })
      .expect(201);
    const before = await businessRows();

    const report = reportOf(await run('apply'));

    expect(report.exitCode).toBe(4);
    expect(report.steps.find((step) => step.key === 'devices.allowlist')).toMatchObject({ status: 'conflict' });
    expect(report.steps.filter((step) => step.status === 'conflict').map((step) => step.key)).toEqual([
      'devices.allowlist',
    ]);
    expect(await businessRows()).toEqual(before);
  }, 300000);

  it('reports a conflict instead of overwriting data that no longer matches the dataset, and blocks what needs it', async () => {
    const login = await request(ctx.app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: INSTALLATION.loginEmail, password: SEED_PASSWORD });
    const token = (login.body as { data: { accessToken: string } }).data.accessToken;
    const { rows } = await ctx.sql.query<{ id: string }>(`SELECT id FROM departments WHERE code = 'DES'`);
    await request(ctx.app.getHttpServer())
      .patch(`/api/v1/departments/${rows[0].id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Thiết kế (đổi tay)' })
      .expect(200);

    const report = reportOf(await run('apply'));
    expect(report.exitCode).toBe(4);
    const departments = report.steps.find((step) => step.key === 'org.departments');
    expect(departments?.status).toBe('conflict');
    expect(departments?.detail).toContain('DES');
    expect(report.steps.find((step) => step.key === 'org.employees')).toMatchObject({ status: 'blocked' });
    const kept = await ctx.sql.query<{ name: string }>(`SELECT name FROM departments WHERE code = 'DES'`);
    expect(kept.rows[0].name).toBe('Thiết kế (đổi tay)');
  }, 300000);
});
