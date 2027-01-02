import type { INestApplicationContext } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { AddressInfo, Server } from 'node:net';
import { SHARED_DEMO_V5 } from '../../../src/cli/seed/fixture/shared-demo-v5';
import { withHistory } from '../../../src/cli/seed/fixture/shared-demo-v5/history';
import { INSTALLATION, INSTALLATION_OPTIONS } from '../../../src/cli/seed/fixture/shared-demo-v5/installation';
import { runSeed, type DemoRunOutcome } from '../../../src/cli/seed/seed-run';
import type { SeedCommandArguments } from '../../../src/cli/seed/seed.arguments';
import { extractPdfText } from '../../../src/cli/seed/steps/pdf-builders';
import { departmentSpendOf, nextMonthOf } from '../../../src/cli/seed/steps/seat-history.policy';
import { subscriptionPrimaryPlan, subscriptionStartDate } from '../../../src/cli/seed/steps/subscription-facts.policy';
import { businessDateAt } from '../../../src/core/business-date';
import { LocalDemoStockIdleTaskApi } from '../../../src/modules/budgets/public/local-demo-stock-idle-task.api';
import { BudgetReviewReminderService } from '../../../src/modules/budgets/review/reminder/budget-review-reminder.service';
import { SeatMonthService } from '../../../src/modules/budgets/seat-month/seat-month.service';
import { BudgetYearEndService } from '../../../src/modules/budgets/year-end/year-end.service';
import { SeatLedgerApi } from '../../../src/modules/catalog/public/seat-ledger.api';
import { LocalDemoCollectorApi } from '../../../src/modules/devices/public/local-demo-collector.api';
import { DemoAccountsApi } from '../../../src/modules/installation/public/demo-accounts.api';
import { InstallationApi } from '../../../src/modules/installation/public/installation.api';
import { DepartureClosureService } from '../../../src/modules/personnel/departure-closure/departure-closure.service';
import { BlockAnnouncementService } from '../../../src/modules/personnel/departure-deadline/block-announcement.service';
import { LocalDemoInvoiceTaskApi } from '../../../src/modules/requests/public/local-demo-invoice-task.api';
import { LocalDemoAllowlistApi } from '../../../src/modules/usage/public/local-demo-allowlist.api';
import { SeedStorage } from '../../support/flows/seed-storage';
import { createHttpTestApp, type HttpTestApp, SEED_PASSWORD } from '../../support/http-test-app';
import { seedSweeperOverrides } from '../../support/seed-sweeper-overrides';
import { queryVd12Ceilings, queryVd16DemoMapMismatches } from '../../support/seed-v6-queries';

const PEPPER = 'seed-history-throttle-pepper-0123';
const FINANCE_TEST_MAILBOX = 'finance-history-vd7h11@saoviet-test.example';

describe('demo seed with two-year history (A3, A15, Task 9-10, VD-7H1..VD-7H14)', () => {
  const secrets = { superAdminPassword: SEED_PASSWORD, demoAccountPassword: 'a demo password for the tests' };
  const seedStorage = new SeedStorage();
  const fixtureWithHistory = withHistory(SHARED_DEMO_V5);
  const today = businessDateAt(new Date(), 'Asia/Ho_Chi_Minh');
  const year = Number(today.slice(0, 4));
  const itOnJan8 = today === '2027-01-08' ? it : it.skip;
  const itInJanuary = today.slice(5, 7) === '01' ? it : it.skip;
  let ctx: HttpTestApp;
  let demo: INestApplicationContext;
  let baseUrl: string;
  let firstApplyReport: Extract<DemoRunOutcome, { report: unknown }>['report'];
  let prevFinanceEnv: string | undefined;

  const login = async (email: string, password = secrets.demoAccountPassword): Promise<string> => {
    const res = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok) throw new Error(`Login failed for ${email}: ${res.status}`);
    return ((await res.json()) as { data: { accessToken: string } }).data.accessToken;
  };

  const apiJson = async <T>(
    token: string,
    method: 'GET' | 'POST' | 'PUT',
    path: string,
    body?: unknown,
  ): Promise<{ status: number; body: T }> => {
    const res = await fetch(`${baseUrl}/api/v1${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    return { status: res.status, body: (await res.json()) as T };
  };

  const reportOf = (outcome: DemoRunOutcome) => {
    if ('refused' in outcome) throw new Error(`refused: ${outcome.refused}`);
    return outcome.report;
  };

  const runApply = (fetchWrap?: typeof globalThis.fetch) => {
    const args: SeedCommandArguments = {
      mode: 'apply',
      fixture: 'shared-demo-v5',
      apiUrl: baseUrl,
      operator: 'TEST-SEED-HISTORY',
      environment: 'LOCAL_TEST',
      json: false,
      allowBootstrap: false,
      secretsStdin: true,
    };
    return runSeed({
      args,
      secrets,
      accounts: demo.get(DemoAccountsApi),
      history: true,
      stockTasks: demo.get(LocalDemoStockIdleTaskApi),
      invoiceTasks: demo.get(LocalDemoInvoiceTaskApi),
      allowlistSeed: demo.get(LocalDemoAllowlistApi),
      collectorSeed: demo.get(LocalDemoCollectorApi),
      ...(fetchWrap ? { fetch: fetchWrap } : {}),
    });
  };

  beforeAll(async () => {
    prevFinanceEnv = process.env.SEED_DEMO_FINANCE_EMAIL;
    process.env.SEED_DEMO_FINANCE_EMAIL = FINANCE_TEST_MAILBOX;

    await seedStorage.start();
    const outboxKeyId = 'test';
    const outboxKey = Buffer.alloc(32, 0x5a).toString('base64');
    ctx = await createHttpTestApp({
      providerOverrides: [...seedSweeperOverrides, seedStorage.override],
      env: {
        AI_ANALYSIS_LOOP_ENABLED: '1',
        OUTBOX_PAYLOAD_KEY_ID: outboxKeyId,
        OUTBOX_PAYLOAD_KEY: outboxKey,
        AUTH_THROTTLE_PEPPER: PEPPER,
      },
    });
    baseUrl = `http://127.0.0.1:${((ctx.app.getHttpServer() as unknown as Server).address() as AddressInfo).port}`;

    const prevKeyId = process.env.OUTBOX_PAYLOAD_KEY_ID;
    const prevKey = process.env.OUTBOX_PAYLOAD_KEY;
    const prevPepper = process.env.AUTH_THROTTLE_PEPPER;
    process.env.OUTBOX_PAYLOAD_KEY_ID = outboxKeyId;
    process.env.OUTBOX_PAYLOAD_KEY = outboxKey;
    process.env.AUTH_THROTTLE_PEPPER = PEPPER;
    try {
      const { SeedGraphModule } = await import('../../../src/cli/seed/seed-graph.module');
      demo = await NestFactory.createApplicationContext(SeedGraphModule, { logger: false });
    } finally {
      if (prevKeyId === undefined) delete process.env.OUTBOX_PAYLOAD_KEY_ID;
      else process.env.OUTBOX_PAYLOAD_KEY_ID = prevKeyId;
      if (prevKey === undefined) delete process.env.OUTBOX_PAYLOAD_KEY;
      else process.env.OUTBOX_PAYLOAD_KEY = prevKey;
      if (prevPepper === undefined) delete process.env.AUTH_THROTTLE_PEPPER;
      else process.env.AUTH_THROTTLE_PEPPER = prevPepper;
    }

    const { InstallationModule } = await import('../../../src/modules/installation/installation.module');
    const install = await NestFactory.createApplicationContext(InstallationModule, { logger: false });
    try {
      await install
        .get(InstallationApi)
        .install(
          { ...INSTALLATION, environment: 'LOCAL_TEST', operatorReference: 'TEST-SEED-HISTORY' },
          SEED_PASSWORD,
          INSTALLATION_OPTIONS,
        );
    } finally {
      await install.close();
    }

    let apiCalls = 0;
    const countingFetch: typeof globalThis.fetch = (input, init) => {
      apiCalls += 1;
      return globalThis.fetch(input, init);
    };
    const startedAt = Date.now();
    firstApplyReport = reportOf(await runApply(countingFetch));
    const elapsedMs = Date.now() - startedAt;
    // Recorded for Task 9 step 4 timing & API volume evidence in PROGRESS-D7-SEED.md.
    console.info(`[seed-history] today=${today} applyMs=${elapsedMs} apiCalls=${apiCalls}`);
    expect(firstApplyReport.steps.filter((s) => s.status !== 'done' && s.status !== 'present')).toEqual([]);
    expect(firstApplyReport.exitCode).toBe(0);
  }, 600_000);

  afterAll(async () => {
    if (prevFinanceEnv === undefined) delete process.env.SEED_DEMO_FINANCE_EMAIL;
    else process.env.SEED_DEMO_FINANCE_EMAIL = prevFinanceEnv;
    await demo?.close();
    await ctx?.close();
    await seedStorage.stop();
  });

  it('reruns idempotently (exit 2), matches DEMO-DATA-MAP and current ceilings, and aligns DB spend with departmentSpendOf', async () => {
    const second = reportOf(await runApply());
    expect(second.exitCode).toBe(2);
    expect((await ctx.app.get(BlockAnnouncementService, { strict: false }).announce()).failed).toBe(0);
    await ctx.app.get(DepartureClosureService, { strict: false }).sweep();
    expect(await queryVd16DemoMapMismatches(ctx)).toEqual([]);

    const finToken = await login(FINANCE_TEST_MAILBOX);
    const getJson = async <T>(path: string): Promise<T> => {
      const res = await apiJson<{ data: T }>(finToken, 'GET', path);
      expect(res.status).toBe(200);
      return res.body.data;
    };
    const ceilings = await queryVd12Ceilings(ctx, getJson, year);
    for (const c of ceilings) {
      expect(c.allocated + c.poolReserve).toBeLessThanOrEqual(c.ceiling);
    }
    if (today.slice(5, 7) === '01') {
      expect(ceilings[0].poolSpentAmount).toBe('0');
    }

    for (const pastYear of [year - 2, year - 1]) {
      const expectedSpend = departmentSpendOf({ fixture: fixtureWithHistory, today }, pastYear);
      const { rows } = await ctx.sql.query<{ dept: string; total: string }>(
        `SELECT d.code AS dept, SUM(smc.amount_minor)::text AS total
           FROM seat_month_charges smc
           JOIN departments d ON d.id = smc.department_id
          WHERE extract(year FROM smc.month)::int = $1
          GROUP BY d.code`,
        [pastYear],
      );
      const actualSpend = new Map(rows.map((r) => [r.dept, Number(r.total)]));
      expect(Object.fromEntries(actualSpend)).toEqual(Object.fromEntries(expectedSpend));

      const { rows: versions } = await ctx.sql.query<{ dept: string; total_minor: string; state: string }>(
        `SELECT d.code AS dept, v.total_minor::text, v.state::text
           FROM budget_versions v
           JOIN cost_centers cc ON cc.id = v.cost_center_id
           JOIN departments d ON d.id = cc.department_id
          WHERE v.year = $1 AND v.never_current = false`,
        [pastYear],
      );
      const versionByDept = new Map(versions.map((v) => [v.dept, v]));
      for (const [dept, spent] of expectedSpend.entries()) {
        if (spent <= 0) continue;
        const ver = versionByDept.get(dept);
        expect(ver).toBeDefined();
        expect(ver!.state).toBe('EXPIRED');
        expect(Number(ver!.total_minor)).toBeGreaterThanOrEqual(spent);
      }
    }
  }, 300_000);

  itOnJan8(
    'VD-7H1, VD-7H2, VD-7H3, VD-7H7, VD-7H14: verifies exact 2025/2026 spend, budgets, 134 confirmed periods, zero history discrepancies, m365 ledger, and contract dates on 2027-01-08',
    async () => {
      const finToken = await login(FINANCE_TEST_MAILBOX);

      // VD-7H1: exact 10 numbers
      for (const [pastYear, expected] of [
        [2025, { ITO: 26_959_081, FIN: 13_132_000, ENG: 13_368_047, DES: 8_332_233, HCN: 386_033 }],
        [2026, { ITO: 55_864_785, FIN: 23_195_000, ENG: 25_003_355, DES: 22_151_000, HCN: 9_643_097 }],
      ] as const) {
        const { rows } = await ctx.sql.query<{ dept: string; total: string }>(
          `SELECT d.code AS dept, SUM(smc.amount_minor)::text AS total
             FROM seat_month_charges smc
             JOIN departments d ON d.id = smc.department_id
            WHERE extract(year FROM smc.month)::int = $1
            GROUP BY d.code`,
          [pastYear],
        );
        expect(Object.fromEntries(rows.map((r) => [r.dept, Number(r.total)]))).toEqual(expected);
      }

      // VD-7H2 (A1): 5 departments budgeted, non-negative remaining, no NO_BUDGET, exact pool idle (3_397_605 / 16_249_763) <= 15% spend & <= reserve (5M / 20M)
      for (const [pastYear, expectedReserve, expectedPoolIdle] of [
        [2025, 5_000_000, 3_397_605],
        [2026, 20_000_000, 16_249_763],
      ] as const) {
        const table = await apiJson<{
          data: {
            items: Array<{
              status: string;
              remainingWithReserve: { amount: string } | null;
              spent: { amount: string };
            }>;
          };
        }>(finToken, 'GET', `/budgets?year=${pastYear}&pageSize=50`);
        expect(table.status).toBe(200);
        expect(table.body.data.items).toHaveLength(5);
        for (const item of table.body.data.items) {
          expect(item.status).not.toBe('NO_BUDGET');
          expect(Number(item.remainingWithReserve?.amount ?? -1)).toBeGreaterThanOrEqual(0);
        }

        const summary = await apiJson<{
          data: {
            sharedPoolReserve: { amount: string } | null;
            sharedPoolUnallocated: { amount: string } | null;
            sharedPoolOverReserve: boolean | null;
            totals: Record<string, { spent: { amount: string } }>;
          };
        }>(finToken, 'GET', `/budgets/summary?year=${pastYear}`);
        expect(summary.status).toBe(200);
        const reserve = Number(summary.body.data.sharedPoolReserve?.amount ?? 0);
        const poolIdle = Number(summary.body.data.sharedPoolUnallocated?.amount ?? 0);
        const totalSpent = Number(summary.body.data.totals.VND?.spent.amount ?? 0);
        expect(reserve).toBe(expectedReserve);
        expect(poolIdle).toBe(expectedPoolIdle);
        expect(poolIdle).toBeLessThanOrEqual(reserve);
        expect(poolIdle).toBeLessThanOrEqual(totalSpent * 0.15);
        expect(summary.body.data.sharedPoolOverReserve).toBe(false);
      }

      // VD-7H3 (A2): exact 1 confirmed invoice per (subscription, month) from start..2026-12 minus 4 GitHub/Jira slots (134 total: 55 + 79, 117 HIST-), zero history discrepancies, GitHub/Jira period invoices MATCHED (6, 6, 5)
      const { rows: invCounts } = await ctx.sql.query<{ yr: string; total: number; hist: number }>(
        `SELECT to_char(service_month, 'YYYY') AS yr,
              count(*)::int AS total,
              count(*) FILTER (WHERE number LIKE 'HIST-%')::int AS hist
         FROM purchase_invoices
        WHERE subscription_id IS NOT NULL
          AND extract(year FROM service_month)::int IN (2025, 2026)
          AND state = 'CONFIRMED'
        GROUP BY 1
        ORDER BY 1`,
      );
      expect(invCounts).toEqual([
        { yr: '2025', total: 55, hist: 55 },
        { yr: '2026', total: 79, hist: 62 },
      ]);

      const expectedPairs = new Set<string>();
      const excludedPairs = new Set(['GitHub:2026-10', 'GitHub:2026-11', 'Jira:2026-10', 'Jira:2026-11']);
      for (const sub of fixtureWithHistory.subscriptions) {
        if (!sub.history || sub.history === 'SEED_MONTH') continue;
        const primaryPlan = subscriptionPrimaryPlan(sub);
        const app = fixtureWithHistory.applications.find((a) => a.plans.some((p) => p.key === primaryPlan));
        expect(app).toBeDefined();
        const startMonth = subscriptionStartDate({ fixture: fixtureWithHistory, today }, sub).slice(0, 7);
        for (let m = startMonth; m <= '2026-12'; m = nextMonthOf(m)) {
          const key = `${app!.name}:${m}`;
          if (!excludedPairs.has(key)) expectedPairs.add(key);
        }
      }
      const { rows: invPairs } = await ctx.sql.query<{ pair: string; cnt: number }>(
        `WITH sub_apps AS (
           SELECT sl.subscription_id, MIN(a.name) AS app_name
             FROM subscription_lines sl
             JOIN plans p ON p.id = sl.plan_id
             JOIN applications a ON a.id = p.application_id
            GROUP BY sl.subscription_id
         )
         SELECT sa.app_name || ':' || to_char(i.service_month, 'YYYY-MM') AS pair,
                count(*)::int AS cnt
           FROM purchase_invoices i
           JOIN sub_apps sa ON sa.subscription_id = i.subscription_id
          WHERE i.subscription_id IS NOT NULL
            AND extract(year FROM i.service_month)::int IN (2025, 2026)
            AND i.state = 'CONFIRMED'
          GROUP BY 1
          ORDER BY 1`,
      );
      const actualPairCounts = new Map(invPairs.map((r) => [r.pair, r.cnt]));
      const missingPairs = [...expectedPairs].filter((pair) => !actualPairCounts.has(pair)).sort();
      const extraPairs = invPairs
        .filter((r) => !expectedPairs.has(r.pair) || r.cnt !== 1)
        .map((r) => `${r.pair} (count=${r.cnt})`);
      expect({ missing: missingPairs, extra: extraPairs }).toEqual({ missing: [], extra: [] });

      const { rows: openDiscrepancies } = await ctx.sql.query<{ number: string; month: string }>(
        `SELECT i.number, to_char(i.service_month, 'YYYY-MM') AS month
         FROM invoice_discrepancy_cases d
         JOIN purchase_invoices i ON i.id = d.purchase_invoice_id
        WHERE d.state = 'OPEN'
          AND extract(year FROM i.service_month)::int IN (2025, 2026)
        ORDER BY i.number`,
      );
      expect(openDiscrepancies).toEqual([
        { number: 'W9-INV-13', month: '2026-12' },
        { number: 'W9-INV-16', month: '2026-12' },
      ]);

      const { rows: periodInvs } = await ctx.sql.query<{ number: string; quantity: number; match_result: string }>(
        `SELECT number, quantity, match_result::text
         FROM purchase_invoices
        WHERE number IN ('W9-INV-GITHUB-202610', 'W9-INV-GITHUB-202611', 'W9-INV-JIRA-202610')
        ORDER BY number`,
      );
      expect(periodInvs).toEqual([
        { number: 'W9-INV-GITHUB-202610', quantity: 6, match_result: 'MATCHED' },
        { number: 'W9-INV-GITHUB-202611', quantity: 6, match_result: 'MATCHED' },
        { number: 'W9-INV-JIRA-202610', quantity: 5, match_result: 'MATCHED' },
      ]);

      // VD-7H7: M365 seat ledger counts on key dates
      const { rows: m365Lines } = await ctx.sql.query<{ id: string }>(
        `SELECT sl.id
         FROM subscription_lines sl
         JOIN plans p ON p.id = sl.plan_id
         JOIN applications a ON a.id = p.application_id
        WHERE a.name = 'Microsoft 365' AND p.name = 'Business Standard'`,
      );
      expect(m365Lines).toHaveLength(1);
      const ledger = ctx.app.get(SeatLedgerApi, { strict: false });
      const map = (await ledger.seatsOnDays([m365Lines[0].id], '2025-01-31', '2027-01-08')).get(m365Lines[0].id)!;
      expect([map.get('2025-01-31'), map.get('2026-11-30'), map.get('2026-12-01'), map.get('2027-01-08')]).toEqual([
        6, 9, 12, 12,
      ]);

      // VD-7H14: contract effectiveFrom <= earliest attached subscription startDate, and PDF prints the same date
      const { rows: contracts } = await ctx.sql.query<{
        number: string;
        effective_from: string;
        earliest_sub_start: string;
        storage_key: string;
      }>(
        `SELECT c.number,
              to_char(c.effective_from, 'YYYY-MM-DD') AS effective_from,
              to_char(MIN(s.start_date), 'YYYY-MM-DD') AS earliest_sub_start,
              COALESCE(d.final_object_key, d.object_key) AS storage_key
         FROM contracts c
         JOIN contract_subscriptions cs ON cs.contract_id = c.id
         JOIN subscriptions s ON s.id = cs.subscription_id
         JOIN document_attachments d ON d.contract_id = c.id
        GROUP BY c.number, c.effective_from, d.final_object_key, d.object_key
        ORDER BY c.number`,
      );
      expect(contracts).toHaveLength(5);
      for (const contract of contracts) {
        expect(contract.effective_from <= contract.earliest_sub_start).toBe(true);
        const pdfBytes = seedStorage.storage.objects.get(contract.storage_key)?.content;
        expect(pdfBytes).toBeDefined();
        expect(extractPdfText(pdfBytes!)).toContain(contract.effective_from);
      }
    },
  );

  itInJanuary(
    'VD-7H5, VD-7H8, VD-7H9, VD-7H11, VD-7H13: verifies year-end/seat-month stability, stock tasks & overdue ratio, no 2026 pool alert, and quiet signing quota in January',
    async () => {
      // VD-7H5: year-end & seat-month API jobs leave past two years untouched
      const snapshot = async () => ({
        cycles: (
          await ctx.sql.query(
            `SELECT year, annual_ceiling_minor::text, shared_pool_reserve_minor::text FROM budget_cycles WHERE year IN ($1, $2) ORDER BY year`,
            [year - 2, year - 1],
          )
        ).rows,
        versions: (
          await ctx.sql.query(
            `SELECT year, cost_center_id, state::text, base_minor::text, reserve_minor::text FROM budget_versions WHERE year IN ($1, $2) ORDER BY year, cost_center_id, number`,
            [year - 2, year - 1],
          )
        ).rows,
        charges: (
          await ctx.sql.query(
            `SELECT extract(year FROM month)::int AS yr, count(*)::int AS cnt, COALESCE(SUM(amount_minor), 0)::text AS sum
             FROM seat_month_charges WHERE extract(year FROM month)::int IN ($1, $2) GROUP BY 1 ORDER BY 1`,
            [year - 2, year - 1],
          )
        ).rows,
      });
      const before = await snapshot();
      await ctx.app.get(BudgetYearEndService, { strict: false }).closeEndedYears();
      await ctx.app.get(SeatMonthService, { strict: false }).chargeEndedMonths(today);
      expect(await snapshot()).toEqual(before);

      // VD-7H8: demo.budget-lite-stock succeeded with the same stock task distribution
      const stockStep = firstApplyReport.steps.find((s) => s.key === 'demo.budget-lite-stock');
      expect(stockStep?.status).toBe('done');
      const { rows: taskStates } = await ctx.sql.query<{ state: string; cnt: number }>(
        `SELECT state::text AS state, count(*)::int AS cnt FROM stock_idle_tasks GROUP BY 1 ORDER BY 1`,
      );
      expect(taskStates).toEqual([
        { state: 'DONE', cnt: 2 },
        { state: 'OPEN', cnt: 2 },
      ]);

      // VD-7H13: overdue stock task matches month -2 stock review (ChatGPT, 11/2026, 40.00%, exceedsIdleRatio = true)
      const finToken = await login(FINANCE_TEST_MAILBOX);
      const taskRes = await apiJson<{
        data: {
          items: Array<{
            subject: { id: string; applicationName: string | null };
            month: string;
            state: string;
            overdue: boolean;
            ratioPercent: string;
          }>;
        };
      }>(finToken, 'GET', '/stock-idle-tasks?pageSize=50');
      expect(taskRes.status).toBe(200);
      const overdueTask = taskRes.body.data.items.find((t) => t.state === 'OPEN' && t.overdue);
      expect(overdueTask).toBeDefined();
      expect(overdueTask!.month).toBe(`${year - 1}-11-01`);
      expect(overdueTask!.ratioPercent).toBe('40.00');

      const reviewRes = await apiJson<{
        data: {
          items: Array<{
            subject: { kind: string; id: string; applicationName: string | null };
            exceedsIdleRatio: boolean;
            ratioPercent: string | null;
          }>;
        };
      }>(
        finToken,
        'GET',
        `/stock-reviews?year=${Number(overdueTask!.month.slice(0, 4))}&month=${Number(overdueTask!.month.slice(5, 7))}&pageSize=50`,
      );
      expect(reviewRes.status).toBe(200);
      const matchingRow = reviewRes.body.data.items.find(
        (r) => r.subject.kind === 'SUBSCRIPTION' && r.subject.id === overdueTask!.subject.id,
      );
      expect(matchingRow).toBeDefined();
      expect(matchingRow!.subject.applicationName).toBe('ChatGPT');
      expect(matchingRow!.exceedsIdleRatio).toBe(true);
      expect(matchingRow!.ratioPercent).toBe(overdueTask!.ratioPercent);

      // VD-7H9: BudgetReviewReminderService.noticeDue emits no pool-over-reserve warning for year-1
      await ctx.app.get(BudgetReviewReminderService, { strict: false }).noticeDue();
      const { rows: poolAlerts } = await ctx.sql.query<{ id: string }>(
        `SELECT id FROM in_app_notifications
        WHERE code = 'BUDGET_SHARED_POOL_OVER_RESERVE'
          AND params->>'year' = $1`,
        [String(year - 1)],
      );
      expect(poolAlerts).toEqual([]);

      // VD-7H11: signing emails sent to Finance equal non-HIST confirmed invoices (17), and API still allows 3 more (total 20) then blocks the 4th
      const { rows: nonHistConfirmed } = await ctx.sql.query<{ cnt: number }>(
        `SELECT count(*)::int AS cnt FROM purchase_invoices WHERE state = 'CONFIRMED' AND number NOT LIKE 'HIST-%'`,
      );
      const expectedMailCount = nonHistConfirmed[0].cnt;
      expect(expectedMailCount).toBe(17);

      const { rows: outboxCounts } = await ctx.sql.query<{ template: string; cnt: number }>(
        `SELECT template, count(*)::int AS cnt
         FROM email_outbox
        WHERE recipient = $1
          AND template IN ('PURCHASE_INVOICE_SIGNING_CODE', 'PURCHASE_INVOICE_SIGNED_RECEIPT')
        GROUP BY template
        ORDER BY template`,
        [FINANCE_TEST_MAILBOX],
      );
      expect(outboxCounts).toEqual([
        { template: 'PURCHASE_INVOICE_SIGNED_RECEIPT', cnt: expectedMailCount },
        { template: 'PURCHASE_INVOICE_SIGNING_CODE', cnt: expectedMailCount },
      ]);

      const { rows: waitingInvs } = await ctx.sql.query<{ id: string }>(
        `SELECT id FROM purchase_invoices WHERE state = 'SUBMITTED' ORDER BY number LIMIT 4`,
      );
      expect(waitingInvs).toHaveLength(4);
      for (let i = 0; i < 3; i++) {
        const res = await apiJson(finToken, 'POST', `/purchase-invoices/${waitingInvs[i].id}/confirmation-challenges`);
        expect(res.status).toBe(201);
      }
      const blocked = await apiJson(
        finToken,
        'POST',
        `/purchase-invoices/${waitingInvs[3].id}/confirmation-challenges`,
      );
      expect(blocked.status).toBe(429);
    },
  );

  itOnJan8(
    'VD-7H12: closes Q3/2026 review, ENG head explains YELLOW line, and Finance signs period on 2027-01-08',
    async () => {
      const finToken = await login(FINANCE_TEST_MAILBOX);
      const created = await apiJson<{ data: { id: string; state: string } }>(
        finToken,
        'POST',
        '/budget-review-periods',
        {
          year: 2026,
          month: 9,
        },
      );
      expect(created.status).toBe(201);
      expect(created.body.data.state).toBe('AWAITING_EXPLANATIONS');
      const periodId = created.body.data.id;

      interface ReviewLine {
        costCenter: { id: string; code: string; name: string } | null;
        light: string;
        spent: { amount: string; currency: string };
        spentAfterMonth: { amount: string; currency: string };
        explanationStatus: string;
      }
      const detail = await apiJson<{ data: { period: { state: string }; items: ReviewLine[] } }>(
        finToken,
        'GET',
        `/budget-review-periods/${periodId}?pageSize=50`,
      );
      expect(detail.status).toBe(200);
      expect(detail.body.data.items).toHaveLength(5);

      const engLine = detail.body.data.items.find((item) => item.costCenter?.code === 'CC-ENG');
      expect(engLine).toBeDefined();
      expect(engLine!.light).toBe('YELLOW');
      expect(engLine!.spent.amount).toBe('18532355');
      expect(engLine!.spentAfterMonth.amount).toBe('6471000');
      expect(engLine!.explanationStatus).toBe('PENDING');

      const { rows: engJanSep } = await ctx.sql.query<{ total: string }>(
        `SELECT COALESCE(SUM(smc.amount_minor), 0)::text AS total
         FROM seat_month_charges smc
         JOIN departments d ON d.id = smc.department_id
        WHERE d.code = 'ENG'
          AND extract(year FROM smc.month)::int = 2026
          AND extract(month FROM smc.month)::int BETWEEN 1 AND 9`,
      );
      expect(engLine!.spent.amount).toBe(engJanSep[0].total);

      const otherLines = detail.body.data.items.filter((item) => item.costCenter?.code !== 'CC-ENG');
      expect(otherLines).toHaveLength(4);
      for (const line of otherLines) {
        expect(line.light).toBe('GREEN');
        expect(line.explanationStatus).toBe('NOT_REQUIRED');
      }

      const engHead = fixtureWithHistory.people.find((p) => p.code === 'NV-ENGH');
      expect(engHead).toBeDefined();
      const engHeadToken = await login(`${engHead!.email}@${fixtureWithHistory.emailDomain}`);
      const explained = await apiJson<{ data: { explanationStatus: string } }>(
        engHeadToken,
        'PUT',
        `/budget-review-periods/${periodId}/lines/${engLine!.costCenter!.id}/explanation`,
        {
          cause: 'Phòng Kỹ thuật tăng thêm ghế GitHub và Jira trong quý 3 cho nhân sự mới.',
          persistence: 'ONGOING',
          action: 'Rà soát ghế trống và tối ưu gói trong kỳ rà soát tiếp theo.',
          knownNeedsToYearEnd: { amount: { amount: '0' }, note: 'Chưa phát sinh nhu cầu mua thêm đến cuối năm.' },
        },
      );
      expect(explained.status).toBe(200);
      expect(explained.body.data.explanationStatus).toBe('EXPLAINED');

      const challenge = await apiJson<{ data: { challengeId: string; statement: { version: string } } }>(
        finToken,
        'POST',
        `/budget-review-periods/${periodId}/confirmation-challenges`,
      );
      expect(challenge.status).toBe(201);
      const code = await demo.get(DemoAccountsApi).readConfirmationCode(challenge.body.data.challengeId);

      const signed = await apiJson<{ data: { state: string } }>(
        finToken,
        'POST',
        `/budget-review-periods/${periodId}/signature`,
        {
          challengeId: challenge.body.data.challengeId,
          code,
          statementVersion: challenge.body.data.statement.version,
          statementAccepted: true,
        },
      );
      expect(signed.status).toBe(200);
      expect(signed.body.data.state).toBe('SIGNED');

      const afterSign = await apiJson<{ data: { period: { state: string }; items: ReviewLine[] } }>(
        finToken,
        'GET',
        `/budget-review-periods/${periodId}?pageSize=50`,
      );
      expect(afterSign.status).toBe(200);
      expect(afterSign.body.data.period.state).toBe('SIGNED');
      expect(afterSign.body.data.items.find((i) => i.costCenter?.code === 'CC-ENG')?.explanationStatus).toBe(
        'EXPLAINED',
      );
    },
  );
});
