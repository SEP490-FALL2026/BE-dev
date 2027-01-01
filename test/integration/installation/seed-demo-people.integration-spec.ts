import type { INestApplicationContext } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { AddressInfo, Server } from 'node:net';
import { dayOffset } from '../../../src/cli/seed/demo-dates';
import { INSTALLATION, INSTALLATION_OPTIONS } from '../../../src/cli/seed/fixture/shared-demo-v5/installation';
import { demoSellerName, extractPdfText, UNRELATED_DEMO_SELLER } from '../../../src/cli/seed/steps/pdf-builders';
import type { SeedCommandArguments } from '../../../src/cli/seed/seed.arguments';
import { runSeed, type DemoRunOutcome } from '../../../src/cli/seed/seed-run';
import { businessDateAt } from '../../../src/core/business-date';
import { LocalDemoStockIdleTaskApi } from '../../../src/modules/budgets/public/local-demo-stock-idle-task.api';
import { LocalDemoCollectorApi } from '../../../src/modules/devices/public/local-demo-collector.api';
import { DemoAccountsApi } from '../../../src/modules/installation/public/demo-accounts.api';
import { InstallationApi } from '../../../src/modules/installation/public/installation.api';
import { TransferRevocationService } from '../../../src/modules/personnel/transfer-effect/transfer-revocation.service';
import { LocalDemoInvoiceTaskApi } from '../../../src/modules/requests/public/local-demo-invoice-task.api';
import { LocalDemoAllowlistApi } from '../../../src/modules/usage/public/local-demo-allowlist.api';
import { SeedStorage } from '../../support/flows/seed-storage';
import { createHttpTestApp, type HttpTestApp, SEED_PASSWORD } from '../../support/http-test-app';
import { pretendBusinessToday } from '../../support/pretend-today';
import { seedSweeperOverrides } from '../../support/seed-sweeper-overrides';

describe('demo people, collector window, AI surfaces and spend cross-check (A5, A9, A10)', () => {
  const secrets = { superAdminPassword: SEED_PASSWORD, demoAccountPassword: 'a demo password for the tests' };
  const seedStorage = new SeedStorage();
  let ctx: HttpTestApp;
  let demo: INestApplicationContext;
  let baseUrl: string;
  let today: string;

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
    method: 'GET' | 'POST',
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

  beforeAll(async () => {
    today = businessDateAt(new Date(), 'Asia/Ho_Chi_Minh');
    await seedStorage.start();
    const outboxKeyId = 'test';
    const outboxKey = Buffer.alloc(32, 0x5a).toString('base64');
    const throttlePepper = 'seed-demo-people-throttle-pepper-01';
    ctx = await createHttpTestApp({
      providerOverrides: [...seedSweeperOverrides, seedStorage.override],
      env: {
        AI_ANALYSIS_LOOP_ENABLED: '1',
        OUTBOX_PAYLOAD_KEY_ID: outboxKeyId,
        OUTBOX_PAYLOAD_KEY: outboxKey,
        AUTH_THROTTLE_PEPPER: throttlePepper,
      },
    });
    baseUrl = `http://127.0.0.1:${((ctx.app.getHttpServer() as unknown as Server).address() as AddressInfo).port}`;

    const prevKeyId = process.env.OUTBOX_PAYLOAD_KEY_ID;
    const prevKey = process.env.OUTBOX_PAYLOAD_KEY;
    const prevPepper = process.env.AUTH_THROTTLE_PEPPER;
    process.env.OUTBOX_PAYLOAD_KEY_ID = outboxKeyId;
    process.env.OUTBOX_PAYLOAD_KEY = outboxKey;
    process.env.AUTH_THROTTLE_PEPPER = throttlePepper;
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
          { ...INSTALLATION, environment: 'LOCAL_TEST', operatorReference: 'TEST-DEMO-PEOPLE' },
          SEED_PASSWORD,
          INSTALLATION_OPTIONS,
        );
    } finally {
      await install.close();
    }

    const args: SeedCommandArguments = {
      mode: 'apply',
      fixture: 'shared-demo-v5',
      apiUrl: baseUrl,
      operator: 'TEST-DEMO-PEOPLE',
      environment: 'LOCAL_TEST',
      json: false,
      allowBootstrap: false,
      secretsStdin: true,
    };
    const report = reportOf(
      await runSeed({
        args,
        secrets,
        accounts: demo.get(DemoAccountsApi),
        history: true,
        stockTasks: demo.get(LocalDemoStockIdleTaskApi),
        invoiceTasks: demo.get(LocalDemoInvoiceTaskApi),
        allowlistSeed: demo.get(LocalDemoAllowlistApi),
        collectorSeed: demo.get(LocalDemoCollectorApi),
      }),
    );
    expect(report.steps.filter((s) => s.status !== 'done' && s.status !== 'present')).toEqual([]);
    expect(report.exitCode).toBe(0);
  }, 600_000);

  afterAll(async () => {
    await demo?.close();
    await ctx?.close();
    await seedStorage.stop();
  });

  it('VD-7A9: returns HAS_DATA for NV-ENG2 Claude Code on D0-29..D0 and PARTIAL when viewed on D0+1 through D0+1', async () => {
    const itToken = await login('quan.ly@saoviet.example');
    const { rows: empRows } = await ctx.sql.query<{ id: string }>(
      `SELECT id FROM employees WHERE employee_code = 'NV-ENG2'`,
    );
    const { rows: appRows } = await ctx.sql.query<{ id: string }>(`SELECT id FROM applications WHERE name = 'Claude'`);
    const from = dayOffset(today, -29);
    const onSeedDay = await apiJson<{ data: { status: string } }>(
      itToken,
      'GET',
      `/employees/${empRows[0].id}/usage-software/${appRows[0].id}?from=${from}&to=${today}`,
    );
    expect(onSeedDay.status).toBe(200);
    expect(onSeedDay.body.data.status).toBe('HAS_DATA');

    const tomorrow = dayOffset(today, 1);
    const spy = pretendBusinessToday(ctx.app, tomorrow);
    try {
      const nextDay = await apiJson<{ data: { status: string } }>(
        itToken,
        'GET',
        `/employees/${empRows[0].id}/usage-software/${appRows[0].id}?from=${from}&to=${tomorrow}`,
      );
      expect(nextDay.status).toBe(200);
      expect(nextDay.body.data.status).toBe('PARTIAL');
    } finally {
      spy.mockRestore();
    }
  });

  it('VD-7A10: NV-DES1 and NV-ENG2 each hold >= 2 active apps, >= 1 AWAITING_EXECUTION/EXECUTING request, and 0 open offboardings/transfers', async () => {
    for (const code of ['NV-DES1', 'NV-ENG2']) {
      const { rows: activeApps } = await ctx.sql.query<{ n: string }>(
        `SELECT count(DISTINCT p.application_id) AS n
           FROM license_assignments la
           JOIN employees e ON e.id = la.employee_id
           JOIN plans p ON p.id = la.plan_id
          WHERE e.employee_code = $1
            AND la.failed_at IS NULL
            AND la.cancelled_at IS NULL
            AND (la.valid_until IS NULL OR la.valid_until > $2::date)`,
        [code, today],
      );
      expect(Number(activeApps[0].n)).toBeGreaterThanOrEqual(2);

      const { rows: inFlight } = await ctx.sql.query<{ n: string }>(
        `SELECT count(*) AS n
           FROM access_requests r
           JOIN access_request_beneficiaries b ON b.request_id = r.id
           JOIN employees e ON e.id = b.employee_id
          WHERE e.employee_code = $1
            AND r.state IN ('AWAITING_EXECUTION', 'EXECUTING')`,
        [code],
      );
      expect(Number(inFlight[0].n)).toBeGreaterThanOrEqual(1);

      const { rows: openOff } = await ctx.sql.query<{ n: string }>(
        `SELECT count(*) AS n FROM offboarding_cases o JOIN employees e ON e.id = o.employee_id
          WHERE e.employee_code = $1 AND o.closed_at IS NULL AND o.state <> 'CANCELLED'`,
        [code],
      );
      expect(Number(openOff[0].n)).toBe(0);

      const { rows: openTr } = await ctx.sql.query<{ n: string }>(
        `SELECT count(*) AS n FROM department_transfers t JOIN employees e ON e.id = t.employee_id
          WHERE e.employee_code = $1 AND t.closed_at IS NULL AND t.status <> 'CANCELLED'`,
        [code],
      );
      expect(Number(openTr[0].n)).toBe(0);
    }
  });

  it('VD-7A11: R06 (NV-ENGH) and R22 (NV-CEO) AI cards have provisional = false and W8-INV-01 reading is COMPLETED with prefill', async () => {
    const { rows: reqs } = await ctx.sql.query<{ id: string; marker: string }>(
      `SELECT id, substring(business_reason from '^(\\[W8-R[0-9]+\\])') AS marker
         FROM access_requests
        WHERE business_reason LIKE '[W8-R06]%' OR business_reason LIKE '[W8-R22]%'`,
    );
    const idOf = (marker: string) => reqs.find((r) => r.marker === marker)!.id;

    const headToken = await login('cuong.le@saoviet.example');
    const r06 = await apiJson<{ data: { analysis: { provisional: boolean } | null } }>(
      headToken,
      'GET',
      `/access-requests/${idOf('[W8-R06]')}/decision-analysis`,
    );
    expect(r06.status).toBe(200);
    expect(r06.body.data.analysis?.provisional).toBe(false);

    const ceoToken = await login('an.nguyen@saoviet.example');
    const r22 = await apiJson<{ data: { analysis: { provisional: boolean } | null } }>(
      ceoToken,
      'GET',
      `/access-requests/${idOf('[W8-R22]')}/decision-analysis`,
    );
    expect(r22.status).toBe(200);
    expect(r22.body.data.analysis?.provisional).toBe(false);

    const { rows: readings } = await ctx.sql.query<{ id: string }>(
      `SELECT r.id
         FROM purchase_invoice_readings r
         JOIN purchase_invoice_documents pid ON pid.document_id = r.document_id
         JOIN purchase_invoices i ON i.id = pid.purchase_invoice_id
        WHERE i.number = 'W8-INV-01'
        ORDER BY r.created_at DESC LIMIT 1`,
    );
    expect(readings).toHaveLength(1);
    const itToken = await login('quan.ly@saoviet.example');
    const readingRes = await apiJson<{
      data: {
        reading: {
          status: string;
          prefill: { body: { quantity?: number; netAmount?: { amount: string } } } | null;
        };
      };
    }>(itToken, 'GET', `/purchase-invoice-readings/${readings[0].id}`);
    expect(readingRes.status).toBe(200);
    expect(readingRes.body.data.reading.status).toBe('COMPLETED');
    expect(readingRes.body.data.reading.prefill?.body.quantity).toBe(12);
    expect(readingRes.body.data.reading.prefill?.body.netAmount).toEqual({ amount: '3756000' });
  });

  it('VD-7A15: Finance signing queue has exactly one invoice flagged SELLER_NAME_DIFFERS (W9-INV-17) and reading sellerName matches PDF seller line', async () => {
    const finToken = await login('phuc.trinh@saoviet.example');
    const queue = await apiJson<{
      data: { items: Array<{ vendorInvoiceNumber: string; flags: string[] }> };
    }>(finToken, 'GET', '/purchase-invoices?state=SUBMITTED&pageSize=50');
    expect(queue.status).toBe(200);
    const flagged = queue.body.data.items.filter((item) => item.flags.includes('SELLER_NAME_DIFFERS'));
    expect(flagged.map((item) => item.vendorInvoiceNumber)).toEqual(['W9-INV-17']);

    const { rows: sellerRows } = await ctx.sql.query<{
      number: string;
      storage_key: string;
      reading_seller: string | null;
    }>(
      `SELECT i.number,
              COALESCE(d.final_object_key, d.object_key) AS storage_key,
              r.fields->'fields'->'sellerName'->>'value' AS reading_seller
         FROM purchase_invoices i
         JOIN purchase_invoice_documents pid ON pid.purchase_invoice_id = i.id
         JOIN document_attachments d ON d.id = pid.document_id
         JOIN purchase_invoice_readings r ON r.document_id = pid.document_id
        WHERE i.number IN ('W9-INV-17', 'W8-INV-04')
        ORDER BY i.number`,
    );
    expect(sellerRows.map((row) => row.number)).toEqual(['W8-INV-04', 'W9-INV-17']);
    for (const row of sellerRows) {
      const pdfFlat = extractPdfText(seedStorage.storage.objects.get(row.storage_key)!.content!).replace(/\s+/g, ' ');
      const sellerLine = /Đơn vị bán hàng:\s*(.+?)\s+Mã số thuế \(Bên bán\):/.exec(pdfFlat)?.[1]?.trim();
      const expected = row.number === 'W9-INV-17' ? UNRELATED_DEMO_SELLER.name : demoSellerName('Figma');
      expect(sellerLine).toBe(expected);
      expect(row.reading_seller).toBe(sellerLine);
    }
  });

  it('VD-7A16: NV-CEO approving R21 and R22 without confirmations returns 422 POLICY.CROSS_CHECK_UNCONFIRMED without changing state', async () => {
    const ceoToken = await login('an.nguyen@saoviet.example');
    const policyRes = await apiJson<{
      data: { policyVersionId: string; step: { checklist: Array<{ code: string; check: 'SYSTEM' | 'PERSON' }> } };
    }>(ceoToken, 'GET', '/policies/POL-MF1/steps/1.7');
    expect(policyRes.status).toBe(200);
    const checklist = {
      policyVersionId: policyRes.body.data.policyVersionId,
      answers: policyRes.body.data.step.checklist
        .filter((item) => item.check === 'PERSON')
        .map((item) => ({ itemCode: item.code, answer: 'YES' as const })),
    };

    const { rows: reqs } = await ctx.sql.query<{ id: string; marker: string }>(
      `SELECT id, substring(business_reason from '^(\\[W8-R[0-9]+\\])') AS marker
         FROM access_requests
        WHERE business_reason LIKE '[W8-R21]%' OR business_reason LIKE '[W8-R22]%'`,
    );
    const { rows: heldPlanRows } = await ctx.sql.query<{ id: string; label: string }>(
      `SELECT p.id, a.name || ' ' || p.name AS label FROM plans p JOIN applications a ON a.id = p.application_id`,
    );
    const planLabel = new Map(heldPlanRows.map((row) => [row.id, row.label]));

    for (const [marker, expectedHeld] of [
      ['[W8-R21]', 'ChatGPT Business'],
      ['[W8-R22]', 'Microsoft 365'],
    ] as const) {
      const requestId = reqs.find((r) => r.marker === marker)!.id;
      const res = await apiJson<{
        error: {
          code: string;
          details?: {
            mismatches?: Array<{ questionCode: string; heldPlans?: Array<{ planId: string; planName: string }> }>;
          };
        };
      }>(ceoToken, 'POST', `/access-requests/${requestId}/spend-approval`, { decision: 'APPROVE', checklist });

      expect(res.status).toBe(422);
      expect(res.body.error.code).toBe('POLICY.CROSS_CHECK_UNCONFIRMED');
      const mismatch = res.body.error.details?.mismatches?.[0];
      expect(mismatch?.questionCode).toBe('1.7-08');
      const heldLabels = (mismatch?.heldPlans ?? []).map((p) => planLabel.get(p.planId) ?? p.planName);
      expect(heldLabels.some((label) => label.includes(expectedHeld))).toBe(true);

      const { rows: stateRows } = await ctx.sql.query<{ state: string }>(
        `SELECT state::text FROM access_requests WHERE id = $1`,
        [requestId],
      );
      expect(stateRows[0].state).toBe('AWAITING_SPEND_DECISION');
    }
  });

  it('VD-7A6: NV-ENG2 transfer preview matches IT grant queue and ENG department member openRequestCount (FB-19)', async () => {
    const { rows: empRows } = await ctx.sql.query<{ id: string }>(
      `SELECT id FROM employees WHERE employee_code = 'NV-ENG2'`,
    );
    const { rows: deptRows } = await ctx.sql.query<{ id: string; code: string }>(
      `SELECT id, code FROM departments WHERE code IN ('ENG', 'DES')`,
    );
    const eng2Id = empRows[0].id;
    const engId = deptRows.find((d) => d.code === 'ENG')!.id;
    const desId = deptRows.find((d) => d.code === 'DES')!.id;

    const saToken = await login(INSTALLATION.loginEmail, SEED_PASSWORD);
    const previewRes = await apiJson<{
      data: {
        grantSummary: { waitingGrant: number; granting: number };
        openRequestsToCancel: unknown[];
        provisioningInFlight: unknown[];
      };
    }>(saToken, 'POST', '/department-transfers/preview', {
      employeeId: eng2Id,
      toDepartmentId: desId,
      effectiveOn: today,
      groundsNote: 'Điều chuyển nhân sự kiểm chứng đối chiếu màn hình (VD-7A6)',
    });
    expect(previewRes.status).toBe(200);
    const preview = previewRes.body.data;

    const { rows: paidPlanRows } = await ctx.sql.query<{ id: string }>(
      `SELECT id FROM plans WHERE provisioning_type <> 'K5'`,
    );
    const paidPlans = new Set(paidPlanRows.map((p) => p.id));

    const itToken = await login('quan.ly@saoviet.example');
    const waitingRes = await apiJson<{ data: { items: Array<{ plan: { planId: string } }> } }>(
      itToken,
      'GET',
      `/grant-queue?beneficiaryEmployeeId=${eng2Id}&state=WAITING&pageSize=100`,
    );
    const executingRes = await apiJson<{ data: { items: Array<{ plan: { planId: string } }> } }>(
      itToken,
      'GET',
      `/grant-queue?beneficiaryEmployeeId=${eng2Id}&state=EXECUTING&pageSize=100`,
    );
    expect(waitingRes.status).toBe(200);
    expect(executingRes.status).toBe(200);
    const paidWaitingAndExecuting = [...waitingRes.body.data.items, ...executingRes.body.data.items].filter((item) =>
      paidPlans.has(item.plan.planId),
    ).length;
    expect(preview.grantSummary.waitingGrant + preview.grantSummary.granting).toBe(paidWaitingAndExecuting);
    expect(paidWaitingAndExecuting).toBeGreaterThan(0);

    const tasksRes = await apiJson<{
      data: {
        items: Array<{
          kind: string;
          status: string;
          beneficiary: { employeeId: string } | null;
          plan: { provisioningType: string } | null;
        }>;
      };
    }>(itToken, 'GET', '/provisioning-tasks?pageSize=100');
    expect(tasksRes.status).toBe(200);
    const paidActiveGrantTasks = tasksRes.body.data.items.filter(
      (task) =>
        task.beneficiary?.employeeId === eng2Id &&
        task.kind === 'GRANT' &&
        (task.status === 'QUEUED' || task.status === 'IN_PROGRESS') &&
        task.plan?.provisioningType !== 'K5',
    ).length;
    expect(preview.grantSummary.granting).toBe(paidActiveGrantTasks);

    const headToken = await login('cuong.le@saoviet.example');
    const memberRes = await apiJson<{ data: { openRequestCount: number } }>(
      headToken,
      'GET',
      `/departments/${engId}/employees/${eng2Id}`,
    );
    expect(memberRes.status).toBe(200);
    expect(preview.openRequestsToCancel.length + preview.provisioningInFlight.length).toBe(
      memberRes.body.data.openRequestCount,
    );
  });

  it('VD-7A6b: NV-ENG2 recorded transfer after sweep matches preview moneyBack on all three rows and total > 0 (FB-20)', async () => {
    const { rows: empRows } = await ctx.sql.query<{ id: string }>(
      `SELECT id FROM employees WHERE employee_code = 'NV-ENG2'`,
    );
    const { rows: deptRows } = await ctx.sql.query<{ id: string }>(`SELECT id FROM departments WHERE code = 'DES'`);
    const payload = {
      employeeId: empRows[0].id,
      toDepartmentId: deptRows[0].id,
      effectiveOn: today,
      groundsNote: 'Điều chuyển nhân sự kiểm chứng moneyBack sau hiệu lực (VD-7A6b)',
    };
    type MoneyRow = Array<{ currency: string; amountMinor: string }>;
    type MoneyBack = {
      cancelledRequests: MoneyRow | null;
      unusedRightMonths: MoneyRow;
      total: MoneyRow | null;
    };

    const saToken = await login(INSTALLATION.loginEmail, SEED_PASSWORD);
    const previewRes = await apiJson<{ data: { moneyBack: MoneyBack } }>(
      saToken,
      'POST',
      '/department-transfers/preview',
      payload,
    );
    expect(previewRes.status).toBe(200);

    const createdRes = await apiJson<{ data: { id: string } }>(saToken, 'POST', '/department-transfers', payload);
    expect(createdRes.status).toBe(201);

    await ctx.app.get(TransferRevocationService, { strict: false }).sweep();

    const detailRes = await apiJson<{ data: { moneyBack: MoneyBack | null } }>(
      saToken,
      'GET',
      `/department-transfers/${createdRes.body.data.id}`,
    );
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.moneyBack).toEqual(previewRes.body.data.moneyBack);
    const totalMinor = Number(detailRes.body.data.moneyBack?.total?.[0]?.amountMinor ?? 0);
    expect(totalMinor).toBeGreaterThan(0);
  });
});
