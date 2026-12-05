import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { INSTALLATION, INSTALLATION_OPTIONS } from '../../../src/cli/seed/fixture/shared-demo-v5/installation';
import { InstallationApi } from '../../../src/modules/installation/public/installation.api';
import type { INestApplicationContext } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { AddressInfo, Server } from 'node:net';
import type { SeedCommandArguments } from '../../../src/cli/seed/seed.arguments';
import { businessDateAt } from '../../../src/core/business-date';
import { addWorkingDays } from '../../../src/core/working-days';
import { dayOffset } from '../../../src/cli/seed/demo-dates';
import { runSeed, type DemoRunOutcome } from '../../../src/cli/seed/seed-run';
import type { FetchLike } from '../../../src/cli/seed/demo-api-client';
import { SHARED_DEMO_V5 } from '../../../src/cli/seed/fixture/shared-demo-v5';
import { extractPdfText, grouped } from '../../../src/cli/seed/steps/pdf-builders';
import { DemoAccountsApi } from '../../../src/modules/installation/public/demo-accounts.api';
import { LocalDemoStockIdleTaskApi } from '../../../src/modules/budgets/public/local-demo-stock-idle-task.api';
import { LocalDemoInvoiceTaskApi } from '../../../src/modules/requests/public/local-demo-invoice-task.api';
import { LocalDemoAllowlistApi } from '../../../src/modules/usage/public/local-demo-allowlist.api';
import { LocalDemoCollectorApi } from '../../../src/modules/devices/public/local-demo-collector.api';
import { UsageRulesSweeper } from '../../../src/modules/optimization/usage-rules/usage-rules.job';
import { BudgetReviewSweeper } from '../../../src/modules/budgets/review/budget-review.job';
import { InvoiceTaskJob } from '../../../src/modules/requests/invoice-task/invoice-task.job';
import { DepartureClosureService } from '../../../src/modules/personnel/departure-closure/departure-closure.service';
import { SeedStorage } from '../../support/flows/seed-storage';
import { createHttpTestApp, HttpTestApp, SEED_PASSWORD } from '../../support/http-test-app';
import { PgRelay } from '../../support/pg-relay';

/**
 * A-04 (RA-08): `ops:seed` run again and again while its own database connections are slow, as through the SSH
 * tunnel of the local path (runbook, path B) or on a loaded host. The API listens directly on a disposable PostgreSQL; the
 * command's Nest graph (demo accounts, apply lock) reaches the same database through a relay that delays every chunk, with
 * the production transaction budget (`DB_TRANSACTION_TIMEOUT_MS` 10 s). Before A-04 the demo accounts were described and
 * written in one transaction whose work grew with the fixture (about 60 sequential statements to describe 14 accounts on
 * a rerun, about 165 to write them): a 100 ms round trip made the first apply fail with `TransientDatabaseError` (P2028).
 */
/** SEED-TABLE §6, as the real seed of 01/12/2026 gave it (the states and counts do not depend on the day). */
const EXPECTED_COUNTS = {
  departments: 5,
  // Owner 02/12/2026: the starting department ADMIN is retired and the Super Admin is in no department.
  activeDepartments: 4,
  superAdminPlacements: 0,
  // D-v6-1: +3 staff (NV-ITO2 for 2nd EFFECTIVE transfer; NV-ENG7, NV-DES5 for 2 closed MF-2 departures) -> 24 total.
  employees: 24,
  // D-v6-2 + FIX-1 C: Slack/Zoom/Adobe removed, Claude Team 2 lines + Figma Professional 2 lines -> 9 active apps, 15 active plans, 8 subscriptions, 4 lots.
  catalog: { applications: 9, plans: 15, subscriptions: 8, lots: 4 },
  r52InAnAcceptedState: 1,
  singleRequests: {
    AWAITING_REQUESTER_REVISION: 3,
    PENDING: 3,
    WAITING_CONTROLLED: 3,
    AWAITING_IT_ASSESSMENT: 2,
    IT_REJECTED: 2,
    AWAITING_SPEND_SUBMISSION: 9,
    AWAITING_SPEND_DECISION: 4,
    AWAITING_EXECUTION: 5,
    EXECUTING: 2,
    // D-v6-3: +2 K4 Visio key grants (R56, R57) so license_keys has >= 2 ASSIGNED keys (11 -> 13).
    COMPLETED: 13,
    REJECTED: 2,
    WITHDRAWN: 2,
    FAILED: 2,
    CANCELLED: 4,
  },
  groupRequests: { COMPLETED: 1, AWAITING_SPEND_SUBMISSION: 1, AWAITING_SPEND_DECISION: 1 },
  drafts: { GRANT: 2, GROUP_GRANT: 1 },
  tickets: { tickets: 4, items: 8 },
  spendQueue: { NONE: 3, USES_RESERVE: 2, BLOCKED: 4 },
  blockedByTheReserveCap: 2,
  stockIdleTasks: { OPEN: 2, DONE: 2 },
  // D-v6-4: R38 moved from Adobe to Figma, plus R56/R57/G03/R27/R25 catalog reassignments -> 13 cross-check overrides.
  overrides: 13,
  revocationsOfTheLeaver: 3,
  retiredApplications: 1,
  budgetAdjustments: { APPROVED: 5 },
  budgetAdjustmentRequests: { SUBMITTED: 2, TRANSFERRED: 2, DECLINED: 2 },
  devices: 14,
  officeActivations: 4,
  budgetVersionsOfTheYear: { APPROVED: 4 },
  // D-v6-5: Y+1 has 4 versions across the 4 Cost Centers (SENT 2, DRAFT 1, CHANGES_REQUESTED 1); ENG/DES proposals REVIEWED (2), FIN DRAFT leaves proposal SUBMITTED (1).
  nextYearBudget: { versions: 4, proposals: { REVIEWED: 2, SUBMITTED: 1 } },
  // D-v6-6: +1 RECORDED, +1 REJECTED notice for >= 2 each state.
  personnelNotices: { PENDING_VERIFICATION: 2, RECORDED: 2, REJECTED: 2 },
  // D-v6-7: +1 REJECTED software proposal (P06) for >= 2 each state.
  softwareProposals: { PENDING: 2, ACCEPTED: 2, REJECTED: 2 },
  // D-v6-8: +1 WAITING_PROVIDER SaaS issue (S10) for >= 2 each state.
  saasIssues: { NEW: 2, IN_PROGRESS: 2, WAITING_PROVIDER: 2, RESOLVED: 2, DUPLICATE: 2 },
  // D-v6-9: +1 COMPLETED return (T04) for >= 2 each state.
  returns: { AWAITING_REVOCATION: 2, COMPLETED: 2 },
  // D-v6-10: 2 subscription renewals (GitHub, Canva) replacing Zoom.
  renewals: { OUTCOME_RECORDED: 2 },
  devicesByState: {
    ACTIVE: 6,
    AWAITING_ACKNOWLEDGEMENT: 1,
    STOP_REQUESTED: 1,
    IN_STOCK: 2,
    BROKEN: 1,
    AWAITING_RETURN: 2,
    RETIRED: 1,
  },
  policyMf1WithTheTwoCrossCheckQuestions: 1,
  repliesToR06: 1,
  peopleOverTheWeeklyCap: 0,
  endDatesBeforeTheFloor: 0,
  // D-v6-11: Adobe usage source removed (7 -> 6 sources, 13 -> 12 imports); NV-ITA2·Figma adds 2nd WAITING_FOR_HEAD; NV-DESH·M365 KEEP adds 2nd CLOSED.
  usageSources: 6,
  usageImports: { COMPLETED: 12 },
  ghostRecommendations: {
    'G1:OPEN': 8,
    'G2:RECLAIM_DECIDED': 3,
    'G2:OPEN': 2,
    'G3:AWAITING_DECISION': 2,
    'G3:WAITING_FOR_HEAD': 1,
    'G4:AWAITING_DECISION': 1,
    'G4:CLOSED': 2,
    'G4:RECLAIM_DECIDED': 1,
    'G4:WAITING_FOR_HEAD': 1,
  },
  seatStates: { ACTIVE: 8, INACTIVE: 8, NO_DATA: 5, UNMATCHED_IDENTITY: 1, INSUFFICIENT_EVIDENCE: 4, EXCLUDED: 24 },
  vendorAccountReview: { 'NO_ASSIGNMENT:OPEN': 2, 'UNMATCHED_IDENTITY:OPEN': 1 },
  collectedUsageByTool: { ANTIGRAVITY_CLI: 107, CLAUDE_CODE: 31, CODEX: 155 },
  // D-v6-12: 5 contracts (MS, Claude, Figma, GitHub, Jira); 16 fixture + 2 historical + 1 GitHub period invoice = 19 total (CONFIRMED 8, SUBMITTED 9, RETURNED 2).
  contracts: 5,
  purchaseInvoices: { CONFIRMED: 8, SUBMITTED: 9, RETURNED: 2 },
  invoiceTasks: { 'DONE:INVOICED': 1 },
  invoiceReadingsByFile: { COMPLETED: 8, FAILED: 1, NOT_READABLE: 1 },
  invoicesWithSnapshot: 8,
};

/** At most this many new Requests a person is named in during the week of the seed (the cap of the system is 10, SEED-TABLE §0). */
const WEEKLY_CAP_OF_THE_DATASET = 8;

describe('ops:seed reruns over a slow database connection (A-04, real API and PostgreSQL)', () => {
  /** One way; a round trip costs twice this. */
  const ONE_WAY_DELAY_MS = 50;
  /** Generous: one demo account's transaction needs at most about 18; the old single transaction needed about 165. */
  const MAX_STATEMENTS_PER_TRANSACTION = 40;
  const demoAccounts = SHARED_DEMO_V5.people.filter((person) => person.account !== null).length;
  const secrets = { superAdminPassword: SEED_PASSWORD, demoAccountPassword: 'a demo password for the tests' };

  // The bytes the seed puts at upload links land in the storage the application reads (BM-10, files of a version).
  const seedStorage = new SeedStorage();
  let ctx: HttpTestApp;
  let relay: PgRelay;
  let demo: INestApplicationContext;
  let baseUrl: string;
  let statements: string[] = [];

  const args = (mode: 'plan' | 'apply'): SeedCommandArguments => ({
    mode,
    fixture: 'shared-demo-v5',
    apiUrl: baseUrl,
    operator: 'TEST-A04',
    environment: 'LOCAL_TEST',
    json: false,
    allowBootstrap: false,
    secretsStdin: true,
  });
  const run = (mode: 'plan' | 'apply', fetch?: FetchLike): Promise<DemoRunOutcome> =>
    runSeed({
      args: args(mode),
      secrets,
      accounts: demo.get(DemoAccountsApi),
      stockTasks: demo.get(LocalDemoStockIdleTaskApi),
      invoiceTasks: demo.get(LocalDemoInvoiceTaskApi),
      allowlistSeed: demo.get(LocalDemoAllowlistApi),
      collectorSeed: demo.get(LocalDemoCollectorApi),
      fetch,
    });
  const reportOf = (outcome: DemoRunOutcome) => {
    if ('refused' in outcome) throw new Error(`refused: ${outcome.refused}`);
    return outcome.report;
  };

  /** The most statements the command ran between one BEGIN and its COMMIT/ROLLBACK, on its relayed connections. */
  function largestTransaction(seen: readonly string[]): number {
    let largest = 0;
    let open: number | null = null;
    for (const sql of seen) {
      if (/^\s*BEGIN\b/i.test(sql)) open = 0;
      else if (/^\s*(COMMIT|ROLLBACK)\b/i.test(sql)) {
        largest = Math.max(largest, open ?? 0);
        open = null;
      } else if (open !== null) open++;
    }
    return largest;
  }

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

  /**
   * What the dataset holds, counted from the database (SEED-TABLE §6 as the real seed gives it: R36, R46 and R47 cannot be seeded, D-20 and D-27).
   * The first run and the second must give the same figures: a rerun writes nothing.
   */
  async function datasetCounts() {
    const one = async (sql: string, params: unknown[] = []): Promise<number> =>
      Number((await ctx.sql.query<{ n: string }>(sql, params)).rows[0].n);
    // SEED-TABLE §0: nothing in use ends before max(30/12 of the year, D0 + 45); D0 is the business day of the run, today.
    const today = businessDateAt(new Date(), 'Asia/Ho_Chi_Minh');
    const floor = [`${today.slice(0, 4)}-12-30`, dayOffset(today, 45)].sort().pop()!;
    const grouped = async (sql: string): Promise<Record<string, number>> =>
      Object.fromEntries(
        (await ctx.sql.query<{ k: string; n: string }>(sql)).rows.map((row) => [row.k, Number(row.n)]),
      );

    return {
      departments: await one('SELECT count(*) AS n FROM departments'),
      activeDepartments: await one(`SELECT count(*) AS n FROM departments WHERE status = 'ACTIVE'`),
      superAdminPlacements: await one(
        `SELECT count(*) AS n FROM employee_placements p JOIN employees e ON e.id = p.employee_id WHERE e.employee_code = 'NV-SA'`,
      ),
      employees: await one('SELECT count(*) AS n FROM employees'),
      catalog: {
        // SEED-TABLE §2 counts the catalog in use; the application IT stopped using (§3.12) is counted beside it.
        applications: await one('SELECT count(*) AS n FROM applications WHERE retired_at IS NULL'),
        plans: await one(
          'SELECT count(*) AS n FROM plans p JOIN applications a ON a.id = p.application_id WHERE a.retired_at IS NULL',
        ),
        subscriptions: await one('SELECT count(*) AS n FROM subscriptions'),
        lots: await one('SELECT count(*) AS n FROM license_lots'),
      },
      singleRequests: await grouped(
        `SELECT state::text AS k, count(*) AS n FROM access_requests WHERE type <> 'GROUP_GRANT' AND state <> 'DRAFT' AND coalesce(business_reason, '') NOT LIKE '[W8-R52]%' GROUP BY 1`,
      ),
      // R52 waits for IT until the sweep of the block moment closes it: it is counted in neither state above (`closedBySystem`).
      r52InAnAcceptedState: await one(
        `SELECT count(*) AS n FROM access_requests WHERE business_reason LIKE '[W8-R52]%' AND state IN ('AWAITING_EXECUTION', 'CANCELLED')`,
      ),
      nextYearBudget: {
        versions: await one('SELECT count(*) AS n FROM budget_versions WHERE year = extract(year FROM now())::int + 1'),
        proposals: await grouped(
          `SELECT state::text AS k, count(*) AS n FROM budget_proposals WHERE year = extract(year FROM now())::int + 1 GROUP BY 1`,
        ),
      },
      groupRequests: await grouped(
        `SELECT state::text AS k, count(*) AS n FROM access_requests WHERE type = 'GROUP_GRANT' AND state <> 'DRAFT' GROUP BY 1`,
      ),
      drafts: await grouped(
        `SELECT type::text AS k, count(*) AS n FROM access_requests WHERE state = 'DRAFT' GROUP BY 1`,
      ),
      tickets: {
        tickets: await one('SELECT count(*) AS n FROM request_tickets'),
        items: await one('SELECT count(*) AS n FROM access_requests WHERE ticket_id IS NOT NULL'),
      },
      // The Requests that wait at the spend step, by what the last check of their budget said (none: still in the queue).
      spendQueue: await grouped(
        `SELECT coalesce(o.outcome::text, 'NONE') AS k, count(*) AS n
           FROM access_requests r
           LEFT JOIN LATERAL (SELECT c.outcome FROM request_budget_checks c WHERE c.request_id = r.id ORDER BY c.number DESC LIMIT 1) o ON true
          WHERE r.state = 'AWAITING_SPEND_SUBMISSION' AND r.type <> 'GROUP_GRANT' GROUP BY 1`,
      ),
      // The Requests blocked by nothing but the cap of the reserve (budget-lite H2): the amount itself the reserve could hold.
      blockedByTheReserveCap: await one(
        `SELECT count(*) AS n FROM access_requests r
           JOIN LATERAL (SELECT c.block_reasons FROM request_budget_checks c WHERE c.request_id = r.id ORDER BY c.number DESC LIMIT 1) last ON true
          WHERE last.block_reasons::text = '{RESERVE_DRAW_OVER_CAP}'`,
      ),
      stockIdleTasks: await grouped(`SELECT state::text AS k, count(*) AS n FROM stock_idle_tasks GROUP BY 1`),
      overrides: await one(
        `SELECT count(*) AS n FROM audit_events WHERE action = 'ACCESS_REQUEST.CROSS_CHECK_OVERRIDDEN'`,
      ),
      revocationsOfTheLeaver: await one(
        `SELECT count(*) AS n FROM provisioning_tasks p
           JOIN license_assignments la ON la.id = p.assignment_id JOIN employees e ON e.id = la.employee_id
          WHERE p.kind = 'REVOKE' AND e.employee_code = 'NV-ENG4' AND p.status IN ('QUEUED', 'IN_PROGRESS')`,
      ),
      retiredApplications: await one('SELECT count(*) AS n FROM applications WHERE retired_at IS NOT NULL'),
      budgetAdjustments: await grouped(`SELECT state::text AS k, count(*) AS n FROM budget_adjustments GROUP BY 1`),
      budgetAdjustmentRequests: await grouped(
        `SELECT state::text AS k, count(*) AS n FROM budget_adjustment_requests GROUP BY 1`,
      ),
      devices: await one('SELECT count(*) AS n FROM managed_devices'),
      officeActivations: await one('SELECT count(*) AS n FROM device_activations'),
      budgetVersionsOfTheYear: await grouped(
        `SELECT state::text AS k, count(*) AS n FROM budget_versions WHERE year = extract(year FROM now())::int GROUP BY 1`,
      ),
      personnelNotices: await grouped(`SELECT status::text AS k, count(*) AS n FROM personnel_notices GROUP BY 1`),
      softwareProposals: await grouped(
        `SELECT state::text AS k, count(*) AS n FROM department_software_proposals GROUP BY 1`,
      ),
      saasIssues: await grouped(`SELECT state::text AS k, count(*) AS n FROM saas_issues GROUP BY 1`),
      returns: await grouped(`SELECT state::text AS k, count(*) AS n FROM return_requests GROUP BY 1`),
      renewals: await grouped(`SELECT state::text AS k, count(*) AS n FROM subscription_renewals GROUP BY 1`),
      // A device is told apart by what the screens show: a holder who did not sign yet, an open request to stop collecting, or none of these.
      devicesByState: await grouped(
        `SELECT CASE
                  WHEN d.retired_at IS NOT NULL THEN 'RETIRED'
                  WHEN d.condition = 'BROKEN' THEN 'BROKEN'
                  WHEN r.id IS NULL AND EXISTS (SELECT 1 FROM device_return_tasks t WHERE t.device_id = d.id AND t.state = 'OPEN') THEN 'AWAITING_RETURN'
                  WHEN r.id IS NULL THEN 'IN_STOCK'
                  WHEN EXISTS (SELECT 1 FROM device_stop_requests s WHERE s.registration_id = r.id AND s.state = 'OPEN') THEN 'STOP_REQUESTED'
                  WHEN r.acknowledged_from IS NULL THEN 'AWAITING_ACKNOWLEDGEMENT'
                  ELSE 'ACTIVE'
                END AS k, count(*) AS n
           FROM managed_devices d LEFT JOIN device_registrations r ON r.device_id = d.id AND r.ended_at IS NULL GROUP BY 1`,
      ),
      // The policy in force holds the two questions of the cross-check (`1.2-08` at the need step, `1.7-08` at the spend step).
      policyMf1WithTheTwoCrossCheckQuestions: await one(
        `SELECT count(*) AS n
           FROM (SELECT DISTINCT ON (v.policy_id) v.content FROM policy_versions v JOIN policies p ON p.id = v.policy_id
                  WHERE p.code = 'POL-MF1' AND v.version_number IS NOT NULL ORDER BY v.policy_id, v.version_number DESC) latest
          WHERE jsonb_path_exists(content, '$.steps[*].checklist[*] ? (@.code == "1.2-08")')
            AND jsonb_path_exists(content, '$.steps[*].checklist[*] ? (@.code == "1.7-08")')`,
      ),
      repliesToR06: await one(
        `SELECT count(*) AS n FROM access_request_replies rp JOIN access_requests r ON r.id = rp.request_id
          WHERE r.business_reason LIKE '[W8-R06]%' AND rp.note <> ''`,
      ),
      // Requests a person is named in (a Request of one person, or a line of a group Request), counted as the limit of the week counts them.
      peopleOverTheWeeklyCap: await one(
        `SELECT count(*) AS n FROM (
           SELECT b.employee_id
             FROM access_request_beneficiaries b
             JOIN access_requests r ON r.id = b.request_id
             LEFT JOIN access_request_lines l ON l.request_id = b.request_id AND l.employee_id = b.employee_id
            WHERE r.state <> 'DRAFT'
              AND ((r.type = 'GRANT' AND r.limit_exemption IS NULL)
                OR (r.type = 'GROUP_GRANT' AND l.employee_id IS NOT NULL AND l.limit_exemption IS NULL))
            GROUP BY b.employee_id HAVING count(*) > $1) over_cap`,
        [WEEKLY_CAP_OF_THE_DATASET],
      ),
      contracts: await one('SELECT count(*) AS n FROM contracts'),
      purchaseInvoices: await grouped(`SELECT state::text AS k, count(*) AS n FROM purchase_invoices GROUP BY 1`),
      invoiceTasks: await grouped(
        `SELECT state || ':' || coalesce(closed_reason, 'NONE') AS k, count(*) AS n FROM invoice_tasks GROUP BY 1`,
      ),
      invoiceReadingsByFile: await grouped(
        `SELECT status AS k, count(DISTINCT document_id) AS n FROM purchase_invoice_readings GROUP BY 1`,
      ),
      invoicesWithSnapshot: await one(
        'SELECT count(*) AS n FROM purchase_invoices WHERE reconciliation_snapshot IS NOT NULL',
      ),
      usageSources: await one('SELECT count(*) AS n FROM usage_sources'),
      usageImports: await grouped(`SELECT status::text AS k, count(*) AS n FROM usage_imports GROUP BY 1`),
      ghostRecommendations: await grouped(
        `SELECT "group"::text || ':' || state::text AS k, count(*) AS n FROM ghost_seat_recommendations GROUP BY 1`,
      ),
      seatStates: await grouped(`SELECT status::text AS k, count(*) AS n FROM ghost_seat_seat_states GROUP BY 1`),
      vendorAccountReview: await grouped(
        `SELECT source::text || ':' || state::text AS k, count(*) AS n FROM vendor_account_discrepancies GROUP BY 1`,
      ),
      collectedUsageByTool: await grouped(`SELECT tool::text AS k, count(*) AS n FROM ai_usage_days GROUP BY 1`),
      endDatesBeforeTheFloor: await one(
        `SELECT (SELECT count(*) FROM subscriptions WHERE end_date < $1::date)
              + (SELECT count(*) FROM license_assignments WHERE expected_end_date < $1::date) AS n`,
        [floor],
      ),
    };
  }

  async function demoAccountRows(): Promise<{ accounts: number; created: number }> {
    const accounts = await ctx.sql.query<{ n: string }>(
      `SELECT count(*) AS n FROM app_users WHERE normalized_login_email LIKE '%@saoviet.example' AND normalized_login_email <> 'system.admin@saoviet.example'`,
    );
    const created = await ctx.sql.query<{ n: string }>(
      `SELECT count(*) AS n FROM audit_events WHERE action = 'DEMO_DATASET.ACCOUNT_CREATED' AND operator_reference = $1`,
      ['DEMO_DATASET:shared-demo-v5:TEST-A04'],
    );
    return { accounts: Number(accounts.rows[0].n), created: Number(created.rows[0].n) };
  }

  beforeAll(async () => {
    await seedStorage.start();
    const outboxKeyId = 'test';
    const outboxKey = Buffer.alloc(32, 0x5a).toString('base64');
    ctx = await createHttpTestApp({
      // The five-minute sweeps must not rewrite seat snapshots or open stock tasks between seed reruns; the seed still runs the real rules via API.
      providerOverrides: [
        seedStorage.override,
        { token: UsageRulesSweeper, useValue: {} },
        { token: BudgetReviewSweeper, useValue: {} },
        { token: InvoiceTaskJob, useValue: {} },
      ],
      // The seed asks for readings of invoices and waits for the cards of the analysis: the worker of the AI work runs.
      env: { AI_ANALYSIS_LOOP_ENABLED: '1', OUTBOX_PAYLOAD_KEY_ID: outboxKeyId, OUTBOX_PAYLOAD_KEY: outboxKey },
    });
    baseUrl = `http://127.0.0.1:${((ctx.app.getHttpServer() as unknown as Server).address() as AddressInfo).port}`;

    const direct = new URL(ctx.database.url);
    relay = await PgRelay.start(direct.hostname, Number(direct.port || 5432));
    relay.observe((sql) => statements.push(sql));
    const relayed = new URL(ctx.database.url);
    relayed.hostname = '127.0.0.1';
    relayed.port = String(relay.port);
    // The command's graph validates its environment when it is imported: only it connects through the relay.
    const directUrl = process.env.TEST_DATABASE_URL;
    const prevKeyId = process.env.OUTBOX_PAYLOAD_KEY_ID;
    const prevKey = process.env.OUTBOX_PAYLOAD_KEY;
    process.env.TEST_DATABASE_URL = relayed.toString();
    process.env.OUTBOX_PAYLOAD_KEY_ID = outboxKeyId;
    process.env.OUTBOX_PAYLOAD_KEY = outboxKey;
    try {
      const { SeedGraphModule } = await import('../../../src/cli/seed/seed-graph.module');
      demo = await NestFactory.createApplicationContext(SeedGraphModule, { logger: false });
    } finally {
      process.env.TEST_DATABASE_URL = directUrl;
      if (prevKeyId === undefined) delete process.env.OUTBOX_PAYLOAD_KEY_ID;
      else process.env.OUTBOX_PAYLOAD_KEY_ID = prevKeyId;
      if (prevKey === undefined) delete process.env.OUTBOX_PAYLOAD_KEY;
      else process.env.OUTBOX_PAYLOAD_KEY = prevKey;
    }
    // Installed after the command's graph: both graphs read the environment validated on first import, so importing the
    // installation module first would pin the command to the direct connection and the relay would see nothing.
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
  }, 300000);

  afterAll(async () => {
    await demo?.close();
    await relay?.stop();
    await ctx?.close();
    await seedStorage.stop();
  });

  beforeEach(() => {
    statements = [];
    relay.delay(ONE_WAY_DELAY_MS);
  });

  afterEach(() => relay.delay(0));

  it('applies the whole dataset with a 100 ms round trip, each transaction bounded whatever the fixture size', async () => {
    const first = reportOf(await run('apply'));

    expect(first.steps.filter((step) => step.status !== 'done' && step.status !== 'present')).toEqual([]);
    expect(first.exitCode).toBe(0);
    expect(statements.length).toBeGreaterThan(demoAccounts * 4);
    expect(largestTransaction(statements)).toBeLessThanOrEqual(MAX_STATEMENTS_PER_TRANSACTION);
    expect(await demoAccountRows()).toEqual({
      accounts: demoAccounts + SHARED_DEMO_V5.accountStates.invited.length,
      created: demoAccounts,
    });
    expect(await heldAdvisoryLocks()).toBe(0);
    expect(await datasetCounts()).toEqual(EXPECTED_COUNTS);
  }, 600000);

  it('runs again twice over the same slow connection: nothing to change, nothing written twice, no lock left', async () => {
    for (const attempt of [2, 3]) {
      statements = [];
      const again = reportOf(await run('apply'));

      expect({
        attempt,
        exitCode: again.exitCode,
        notPresent: again.steps.filter((s) => s.status !== 'present'),
      }).toEqual({ attempt, exitCode: 2, notPresent: [] });
      expect(largestTransaction(statements)).toBeLessThanOrEqual(MAX_STATEMENTS_PER_TRANSACTION);
      expect(await demoAccountRows()).toEqual({
        accounts: demoAccounts + SHARED_DEMO_V5.accountStates.invited.length,
        created: demoAccounts,
      });
      expect(await heldAdvisoryLocks()).toBe(0);
      expect(await datasetCounts()).toEqual(EXPECTED_COUNTS);
    }
  }, 600000);

  it('keeps exactly one deliberate quantity-discrepancy case after signing and reruns, with the one-touch invoices matched', async () => {
    const deliberate = await ctx.sql.query<{
      state: string;
      match_result: string;
      mismatches: string[];
      case_state: string;
    }>(
      `SELECT i.state::text, i.match_result::text, c.mismatches, c.state::text AS case_state
         FROM purchase_invoices i JOIN invoice_discrepancy_cases c ON c.purchase_invoice_id = i.id
        WHERE i.number = $1`,
      ['W9-INV-13'],
    );
    expect(deliberate.rows).toEqual([
      {
        state: 'CONFIRMED',
        match_result: 'PRICE_QUANTITY_EXCEPTION',
        mismatches: ['QUANTITY', 'EXPECTED_AMOUNT'],
        case_state: 'OPEN',
      },
    ]);
    const oneTouch = await ctx.sql.query<{ number: string; match_result: string; flags: string[]; cases: number }>(
      `SELECT i.number, i.match_result::text, i.flags,
              (SELECT count(*)::int FROM invoice_discrepancy_cases c WHERE c.purchase_invoice_id = i.id) AS cases
         FROM purchase_invoices i WHERE i.number IN ($1, $2) ORDER BY i.number`,
      ['W9-INV-11', 'W9-INV-12'],
    );
    expect(oneTouch.rows).toHaveLength(2);
    for (const row of oneTouch.rows) {
      expect(row.match_result).toBe('MATCHED');
      expect(row.flags).not.toContain('OVER_APPROVED');
      expect(row.cases).toBe(0);
    }
  });

  it('keeps the report of a run whose lock connection broke half-way (the server already released the lock)', async () => {
    relay.delay(0);
    let terminated = false;
    // After the target is proven and the lock taken, the first read of a step: the lock's session is ended server-side.
    const breakLock: FetchLike = async (url, init) => {
      if (!terminated && url.includes('/departments')) {
        terminated = true;
        await ctx.sql.query(
          `SELECT pg_terminate_backend(l.pid) FROM pg_locks l
            WHERE l.locktype = 'advisory' AND l.granted AND l.pid <> pg_backend_pid()
              AND l.database = (SELECT oid FROM pg_database WHERE datname = current_database())`,
        );
      }
      return fetch(url, init);
    };

    const outcome = await run('apply', breakLock);

    expect(terminated).toBe(true);
    expect(reportOf(outcome).exitCode).toBe(2);
    expect(await heldAdvisoryLocks()).toBe(0);
  }, 300000);

  describe('seed-demo-v6 business assertions (VD-1 to VD-11)', () => {
    let financeToken: string;
    const year = Number(businessDateAt(new Date(), 'Asia/Ho_Chi_Minh').slice(0, 4));

    const getJson = async <T>(path: string): Promise<T> => {
      const res = await fetch(`${baseUrl}/api/v1${path}`, {
        headers: { Authorization: `Bearer ${financeToken}` },
      });
      if (!res.ok) throw new Error(`GET ${path} failed with ${res.status}`);
      return ((await res.json()) as { data: T }).data;
    };

    beforeAll(async () => {
      const res = await fetch(`${baseUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'phuc.trinh@saoviet.example', password: secrets.demoAccountPassword }),
      });
      financeToken = ((await res.json()) as { data: { accessToken: string } }).data.accessToken;
    });

    it('VD-1: keeps current-year remaining budget >= 0 for all 4 departments', async () => {
      const page = await getJson<{ items: Array<{ costCenter: { code: string }; remaining: { amount: string } }> }>(
        `/budgets?year=${year}&pageSize=20`,
      );
      expect(page.items).toHaveLength(4);
      for (const row of page.items) {
        expect(Number(row.remaining.amount)).toBeGreaterThanOrEqual(0);
      }
    });

    it('VD-2: sets Y+1 base_minor = ceil(annual active K1+K2 seats * 1.1 / 1000) * 1000 via independent SQL for all 4 departments', async () => {
      const today = businessDateAt(new Date(), 'Asia/Ho_Chi_Minh');
      const { rows } = await ctx.sql.query<{
        dept_code: string;
        annual_minor: string;
        base_minor: string;
      }>(
        `WITH active_paid AS (
           SELECT d.code AS dept_code,
                  COALESCE(
                    SUM(
                      CASE
                        WHEN p.provisioning_type = 'K2' THEN sl.monthly_unit_price_minor * 12
                        WHEN p.provisioning_type = 'K1' THEN p.reference_price_minor * 12
                        ELSE 0
                      END
                    ),
                    0
                  ) AS annual_minor
             FROM departments d
             LEFT JOIN license_assignments la
               ON la.owning_department_id = d.id
              AND (la.valid_until IS NULL OR la.valid_until > $1::date)
             LEFT JOIN plans p
               ON p.id = la.plan_id
              AND p.provisioning_type IN ('K1', 'K2')
             LEFT JOIN subscription_lines sl
               ON sl.subscription_id = la.subscription_id
              AND sl.plan_id = la.plan_id
            WHERE d.status = 'ACTIVE'
            GROUP BY d.code
         )
         SELECT ap.dept_code, ap.annual_minor::text, v.base_minor::text
           FROM active_paid ap
           JOIN cost_centers cc ON cc.code = 'CC-' || ap.dept_code
           JOIN budget_versions v ON v.cost_center_id = cc.id AND v.year = $2
          ORDER BY ap.dept_code`,
        [today, year + 1],
      );
      expect(rows).toHaveLength(4);
      for (const row of rows) {
        const annual = Number(row.annual_minor);
        expect(annual).toBeGreaterThan(0);
        const expectedBase = Math.ceil((annual * 1.1) / 1000) * 1000;
        const actualBase = Number(row.base_minor);
        expect(Math.abs(actualBase - expectedBase)).toBeLessThanOrEqual(1000);
      }
    });

    it('VD-3: keeps company spendTimingDifference within 5% of companySpent', async () => {
      const summary = await getJson<{
        companySpent: { amount: string } | null;
        spendTimingDifference: { amount: string } | null;
      }>(`/budgets/summary?year=${year}`);
      const spent = Number(summary.companySpent?.amount ?? 0);
      const diff = Number(summary.spendTimingDifference?.amount ?? 0);
      expect(spent).toBeGreaterThan(0);
      expect(Math.abs(diff)).toBeLessThanOrEqual(spent * 0.05);
    });

    it('VD-12: keeps realistic annual ceilings (<= 1.2x allocated + sharedPoolReserve) and D0 shared pool near-exhausted [85%-95%]', async () => {
      for (const targetYear of [year, year + 1]) {
        const { rows: cycles } = await ctx.sql.query<{
          annual_ceiling_minor: string;
          shared_pool_reserve_minor: string;
        }>(
          `SELECT annual_ceiling_minor::text, shared_pool_reserve_minor::text
             FROM budget_cycles
            WHERE year = $1`,
          [targetYear],
        );
        expect(cycles).toHaveLength(1);
        const ceiling = Number(cycles[0].annual_ceiling_minor);
        const poolReserve = Number(cycles[0].shared_pool_reserve_minor);

        const { rows: alloc } = await ctx.sql.query<{ allocated_minor: string }>(
          `SELECT COALESCE(SUM(base_minor + reserve_minor), 0)::text AS allocated_minor
             FROM budget_versions
            WHERE year = $1`,
          [targetYear],
        );
        const allocated = Number(alloc[0].allocated_minor);
        expect(ceiling).toBeGreaterThanOrEqual(allocated + poolReserve);
        expect(ceiling).toBeLessThanOrEqual((allocated + poolReserve) * 1.2);

        if (targetYear === year + 1) {
          expect(poolReserve).toBeLessThanOrEqual(ceiling * 0.1);
        } else {
          expect(poolReserve).toBeLessThanOrEqual(ceiling * 0.25);
          const summary = await getJson<{ sharedPoolUnallocated: { amount: string } | null }>(
            `/budgets/summary?year=${targetYear}`,
          );
          const poolSpent = Number(summary.sharedPoolUnallocated?.amount ?? 0);
          const ratio = poolSpent / poolReserve;
          expect(ratio).toBeGreaterThanOrEqual(0.85);
          expect(ratio).toBeLessThanOrEqual(0.95);
        }
      }
    });

    it('VD-4 & VD-5: renders Vietnamese VAT PDF text layer matching DB figures for CONFIRMED/SUBMITTED invoices, INV-01=12 and INV-08=5', async () => {
      const { rows } = await ctx.sql.query<{
        number: string;
        state: string;
        quantity: number;
        net_minor: string;
        storage_key: string;
        app_name: string | null;
      }>(
        `SELECT i.number, i.state::text, i.quantity, i.net_minor::text, COALESCE(d.final_object_key, d.object_key) AS storage_key,
                COALESCE(a_sub.name, a_lot.name, a_req.name) AS app_name
           FROM purchase_invoices i
           JOIN purchase_invoice_documents pid ON pid.purchase_invoice_id = i.id
           JOIN document_attachments d ON d.id = pid.document_id
           LEFT JOIN subscriptions s ON s.id = i.subscription_id
           LEFT JOIN plans p_sub ON p_sub.id = s.plan_id
           LEFT JOIN applications a_sub ON a_sub.id = p_sub.application_id
           LEFT JOIN license_lots l ON l.id = i.license_lot_id
           LEFT JOIN plans p_lot ON p_lot.id = l.plan_id
           LEFT JOIN applications a_lot ON a_lot.id = p_lot.application_id
           LEFT JOIN access_requests r ON r.id = i.request_id
           LEFT JOIN plans p_req ON p_req.id = r.plan_id
           LEFT JOIN applications a_req ON a_req.id = p_req.application_id
          WHERE i.state IN ('CONFIRMED', 'SUBMITTED') OR i.number = 'W8-INV-08'
          ORDER BY i.number`,
      );
      expect(rows.length).toBeGreaterThanOrEqual(15);
      for (const row of rows) {
        const stored = seedStorage.storage.objects.get(row.storage_key);
        expect(stored?.content).toBeDefined();
        const text = extractPdfText(stored!.content!);
        // VD-5: Vietnamese diacritics preserved verbatim
        expect(text).toContain('Hóa đơn giá trị gia tăng');
        expect(text).toContain('Mã số thuế');
        // VD-4: exact quantity label, net amount, and product name match DB
        expect(text).toContain(`Tổng số lượng: ${row.quantity}`);
        expect(text).toContain(grouped(row.net_minor));
        if (row.app_name) expect(text).toContain(row.app_name);
        if (row.number === 'W8-INV-01') expect(row.quantity).toBe(12);
        if (row.number === 'W8-INV-08') expect(row.quantity).toBe(5);
      }
    });

    it('VD-6: keeps exactly the 8 subscribed applications and removes Slack, Zoom, Adobe everywhere', async () => {
      const { rows: subscribedApps } = await ctx.sql.query<{ name: string }>(
        `SELECT DISTINCT a.name
           FROM subscriptions s
           JOIN subscription_lines sl ON sl.subscription_id = s.id
           JOIN plans p ON p.id = sl.plan_id
           JOIN applications a ON a.id = p.application_id
          ORDER BY a.name`,
      );
      expect(subscribedApps.map((r) => r.name)).toEqual([
        'Canva',
        'ChatGPT',
        'Claude',
        'Figma',
        'GitHub',
        'Google Workspace',
        'Jira',
        'Microsoft 365',
      ]);
      const { rows: removed } = await ctx.sql.query<{ n: string }>(
        `SELECT count(*) AS n FROM applications WHERE lower(name) IN ('slack', 'zoom', 'adobe')`,
      );
      expect(Number(removed[0].n)).toBe(0);
    });

    it('VD-7: seeds Claude Team as 1 workspace, 1 subscription, 2 lines at different prices, and a 2-line invoice', async () => {
      const { rows: lines } = await ctx.sql.query<{
        subscription_id: string;
        workspace_id: string;
        plan_name: string;
        price: string;
      }>(
        `SELECT sl.subscription_id, sl.workspace_id, p.name AS plan_name, sl.monthly_unit_price_minor::text AS price
           FROM subscription_lines sl
           JOIN plans p ON p.id = sl.plan_id
           JOIN applications a ON a.id = p.application_id
          WHERE a.name = 'Claude'
          ORDER BY sl.monthly_unit_price_minor`,
      );
      expect(lines).toHaveLength(2);
      expect(new Set(lines.map((l) => l.subscription_id)).size).toBe(1);
      expect(new Set(lines.map((l) => l.workspace_id)).size).toBe(1);
      expect(lines[0].price).not.toBe(lines[1].price);

      const { rows: claudeInvs } = await ctx.sql.query<{
        number: string;
        line_count: number;
        storage_key: string;
      }>(
        `SELECT i.number, coalesce(array_length(i.subscription_line_ids, 1), 0)::int AS line_count, COALESCE(d.final_object_key, d.object_key) AS storage_key
           FROM purchase_invoices i
           JOIN purchase_invoice_documents pid ON pid.purchase_invoice_id = i.id
           JOIN document_attachments d ON d.id = pid.document_id
          WHERE i.subscription_id = $1`,
        [lines[0].subscription_id],
      );
      expect(claudeInvs.some((inv) => inv.line_count === 2)).toBe(true);
      const twoLine = claudeInvs.find((inv) => inv.line_count === 2)!;
      const pdfText = extractPdfText(seedStorage.storage.objects.get(twoLine.storage_key)!.content!);
      expect(pdfText).toContain('Team Standard');
      expect(pdfText).toContain('Team Premium');
    });

    it('VD-13: verifies every DB plan with a subscription or assignment exists in README official pricing table with URL, access date, and billing period', async () => {
      const readme = readFileSync(
        join(__dirname, '../../../src/cli/seed/fixture/shared-demo-v5/README.md'),
        'utf8',
      );
      const rows = readme
        .split(/\r?\n/)
        .filter((line) => line.startsWith('| ') && line.includes(' · ') && !line.includes('Ứng dụng · Gói'))
        .map((line) =>
          line
            .split('|')
            .slice(1, -1)
            .map((cell) => cell.trim()),
        );
      const byLabel = new Map(
        rows.map((cells) => [cells[0], { billingPeriod: cells[2], url: cells[7], accessedOn: cells[8] }]),
      );

      const { rows: usedPlans } = await ctx.sql.query<{ app_name: string; plan_name: string }>(
        `SELECT DISTINCT a.name AS app_name, p.name AS plan_name
           FROM plans p
           JOIN applications a ON a.id = p.application_id
          WHERE EXISTS (SELECT 1 FROM subscription_lines sl WHERE sl.plan_id = p.id)
             OR EXISTS (SELECT 1 FROM license_assignments la WHERE la.plan_id = p.id)
          ORDER BY a.name, p.name`,
      );
      expect(usedPlans.length).toBeGreaterThanOrEqual(10);
      for (const row of usedPlans) {
        const label = `${row.app_name} · ${row.plan_name}`;
        expect({ label, entry: byLabel.get(label) }).toEqual({
          label,
          entry: expect.objectContaining({
            billingPeriod: expect.stringMatching(/^(Tháng|Năm|Mua một lần)$/),
            url: expect.stringMatching(/^https:\/\/[a-z0-9.-]+\//i),
            accessedOn: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
          }),
        });
      }
    });

    it('VD-14: seeds >= 2 multi-line K2 subscriptions (Claude Team, Figma Professional) with distinct prices and multi-line VAT PDFs', async () => {
      const { rows: multiSubs } = await ctx.sql.query<{
        subscription_id: string;
        app_name: string;
        plan_names: string[];
        prices: string[];
      }>(
        `SELECT sl.subscription_id,
                a.name AS app_name,
                array_agg(p.name ORDER BY sl.monthly_unit_price_minor) AS plan_names,
                array_agg(sl.monthly_unit_price_minor::text ORDER BY sl.monthly_unit_price_minor) AS prices
           FROM subscription_lines sl
           JOIN plans p ON p.id = sl.plan_id
           JOIN applications a ON a.id = p.application_id
          GROUP BY sl.subscription_id, a.name
         HAVING count(DISTINCT sl.plan_id) >= 2
          ORDER BY a.name`,
      );
      expect(multiSubs.map((s) => s.app_name)).toEqual(['Claude', 'Figma']);
      for (const sub of multiSubs) {
        expect(new Set(sub.prices).size).toBeGreaterThanOrEqual(2);
        const { rows: invs } = await ctx.sql.query<{
          number: string;
          line_count: number;
          storage_key: string;
        }>(
          `SELECT i.number,
                  coalesce(array_length(i.subscription_line_ids, 1), 0)::int AS line_count,
                  COALESCE(d.final_object_key, d.object_key) AS storage_key
             FROM purchase_invoices i
             JOIN purchase_invoice_documents pid ON pid.purchase_invoice_id = i.id
             JOIN document_attachments d ON d.id = pid.document_id
            WHERE i.subscription_id = $1`,
          [sub.subscription_id],
        );
        const multiInv = invs.find((inv) => inv.line_count >= 2);
        expect(multiInv).toBeDefined();
        const pdfText = extractPdfText(seedStorage.storage.objects.get(multiInv!.storage_key)!.content!);
        for (const planName of sub.plan_names) expect(pdfText).toContain(planName);
      }
    });

    it('VD-8: covers >= 2 records for each required state in section 1.6', async () => {
      await ctx.app.get(DepartureClosureService).sweep();
      const count = async (sql: string): Promise<number> => Number((await ctx.sql.query<{ n: string }>(sql)).rows[0].n);

      expect(await count(`SELECT count(*) AS n FROM return_requests WHERE state = 'COMPLETED'`)).toBeGreaterThanOrEqual(
        2,
      );
      expect(
        await count(`SELECT count(*) AS n FROM personnel_notices WHERE status = 'RECORDED'`),
      ).toBeGreaterThanOrEqual(2);
      expect(
        await count(`SELECT count(*) AS n FROM personnel_notices WHERE status = 'REJECTED'`),
      ).toBeGreaterThanOrEqual(2);
      expect(
        await count(`SELECT count(*) AS n FROM ghost_seat_recommendations WHERE state = 'CLOSED'`),
      ).toBeGreaterThanOrEqual(2);
      expect(
        await count(`SELECT count(*) AS n FROM ghost_seat_recommendations WHERE state = 'WAITING_FOR_HEAD'`),
      ).toBeGreaterThanOrEqual(2);
      expect(
        await count(`SELECT count(*) AS n FROM department_transfers WHERE status = 'PENDING'`),
      ).toBeGreaterThanOrEqual(2);
      expect(
        await count(`SELECT count(*) AS n FROM department_transfers WHERE status = 'EFFECTIVE'`),
      ).toBeGreaterThanOrEqual(2);
      expect(
        await count(`SELECT count(*) AS n FROM offboarding_cases WHERE closed_at IS NOT NULL`),
      ).toBeGreaterThanOrEqual(2);
      expect(
        await count(`SELECT count(*) AS n FROM budget_versions WHERE year = ${year + 1} AND state = 'SENT'`),
      ).toBeGreaterThanOrEqual(2);
      expect(
        await count(`SELECT count(*) AS n FROM budget_versions WHERE year = ${year + 1} AND state = 'DRAFT'`),
      ).toBeGreaterThanOrEqual(1);
      expect(
        await count(
          `SELECT count(*) AS n FROM budget_versions WHERE year = ${year + 1} AND state = 'CHANGES_REQUESTED'`,
        ),
      ).toBeGreaterThanOrEqual(1);
      expect(await count(`SELECT count(*) AS n FROM subscription_renewals`)).toBeGreaterThanOrEqual(2);
      expect(
        await count(`SELECT count(*) AS n FROM invoice_discrepancy_cases WHERE state = 'OPEN'`),
      ).toBeGreaterThanOrEqual(2);
      expect(
        await count(`SELECT count(*) AS n FROM invoice_discrepancy_cases WHERE state = 'CLOSED'`),
      ).toBeGreaterThanOrEqual(2);
      expect(await count(`SELECT count(*) AS n FROM license_keys WHERE status = 'ASSIGNED'`)).toBeGreaterThanOrEqual(2);
    });

    it('VD-9: preserves MF-5 NO_ASSIGNMENT=2 (ENG1, ITA2) and 0 recommendations on traps T1-T3', async () => {
      const { rows: noAssign } = await ctx.sql.query<{ employee_code: string }>(
        `SELECT e.employee_code
           FROM vendor_account_discrepancies d
           JOIN employees e ON e.id = d.employee_id
          WHERE d.source = 'NO_ASSIGNMENT' AND d.state = 'OPEN'
          ORDER BY e.employee_code`,
      );
      expect(noAssign.map((r) => r.employee_code)).toEqual(['NV-ENG1', 'NV-ITA2']);

      const { rows: trapRecs } = await ctx.sql.query<{ n: string }>(
        `SELECT count(*) AS n
           FROM ghost_seat_recommendations r
           JOIN license_assignments la ON la.id = r.assignment_id
           JOIN employees e ON e.id = la.employee_id
           JOIN plans p ON p.id = la.plan_id
           JOIN applications a ON a.id = p.application_id
          WHERE (e.employee_code = 'NV-ITA2' AND a.name = 'Jira')
             OR (e.employee_code = 'NV-DES2' AND a.name = 'Microsoft 365')
             OR (e.employee_code = 'NV-ITA1' AND a.name = 'Figma')`,
      );
      expect(Number(trapRecs[0].n)).toBe(0);
    });

    it('VD-11: spreads hire dates (<= 3 per date) and sets jobTitle on 100% of demo employees', async () => {
      const { rows: crowded } = await ctx.sql.query<{ n: string }>(
        `SELECT count(*) AS n FROM (SELECT hire_date FROM employees GROUP BY hire_date HAVING count(*) > 3) t`,
      );
      expect(Number(crowded[0].n)).toBe(0);

      const { rows: untitled } = await ctx.sql.query<{ n: string }>(
        `SELECT count(*) AS n FROM employees WHERE employee_code <> 'NV-SA' AND (job_title IS NULL OR btrim(job_title) = '')`,
      );
      expect(Number(untitled[0].n)).toBe(0);
    });

    it('VD-15: keeps all open DB milestones either settled (< D0) or >= D0 + 3 business days (D-v6-fix-1)', async () => {
      const today = businessDateAt(new Date(), 'Asia/Ho_Chi_Minh');
      const minOpen = addWorkingDays(today, 3, new Set());
      const { rows: badMilestones } = await ctx.sql.query<{ source: string; milestone: string }>(
        `SELECT 'budget_cycle.submission' AS source, to_char(submission_deadline, 'YYYY-MM-DD') AS milestone
           FROM budget_cycles
          WHERE submission_deadline >= $1::date AND submission_deadline < $2::date
         UNION ALL
         SELECT 'budget_cycle.decision', to_char(decision_deadline, 'YYYY-MM-DD')
           FROM budget_cycles
          WHERE decision_deadline >= $1::date AND decision_deadline < $2::date
         UNION ALL
         SELECT 'transfer.effective', to_char(effective_on, 'YYYY-MM-DD')
           FROM department_transfers
          WHERE status = 'PENDING' AND effective_on >= $1::date AND effective_on < $2::date
         UNION ALL
         SELECT 'transfer.grace_ends', to_char(grace_ends_on, 'YYYY-MM-DD')
           FROM department_transfers
          WHERE status = 'EFFECTIVE' AND grace_ends_on IS NOT NULL
            AND grace_ends_on >= $1::date AND grace_ends_on < $2::date
         UNION ALL
         SELECT 'offboarding.last_working_day', to_char(last_working_day, 'YYYY-MM-DD')
           FROM offboarding_cases
          WHERE state = 'HANDING_OVER' AND last_working_day >= $1::date AND last_working_day < $2::date`,
        [today, minOpen],
      );
      expect(badMilestones).toEqual([]);
    });
  });
});
