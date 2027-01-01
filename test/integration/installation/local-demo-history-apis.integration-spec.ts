import type { INestApplicationContext } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { randomUUID } from 'node:crypto';
import type { AddressInfo, Server } from 'node:net';
import { INSTALLATION, INSTALLATION_OPTIONS } from '../../../src/cli/seed/fixture/shared-demo-v5/installation';
import { businessDateAt } from '../../../src/core/business-date';
import { SeatLedgerApi } from '../../../src/modules/catalog/public/seat-ledger.api';
import { DemoAccountsApi } from '../../../src/modules/installation/public/demo-accounts.api';
import { InstallationApi } from '../../../src/modules/installation/public/installation.api';
import { SeedStorage } from '../../support/flows/seed-storage';
import { createHttpTestApp, type HttpTestApp, SEED_PASSWORD } from '../../support/http-test-app';
import { seedSweeperOverrides } from '../../support/seed-sweeper-overrides';

const DEMO_PASSWORD = 'demo-history-password-123';
const PEPPER = 'seed-history-throttle-pepper-0123';
const ATTRIBUTION = { operatorReference: 'TEST-TASK-8', environment: 'LOCAL_TEST' as const };
const MINIMAL_PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n', 'ascii');

describe('Task 8 local-demo history APIs & product API guards (VD-7H4, VD-7H11)', () => {
  const seedStorage = new SeedStorage();
  let ctx: HttpTestApp;
  let demo: INestApplicationContext;
  let demoAccounts: DemoAccountsApi;
  let baseUrl: string;
  let today: string;
  let organizationId: string;
  let costCenterId: string;
  let subscriptionId: string;
  let subscriptionLineId: string;
  let finEmployeeId: string;
  let finAppUserId: string;
  let ceoEmployeeId: string;
  let itEmployeeId: string;
  let finToken: string;
  let itToken: string;

  const login = async (email: string, password = DEMO_PASSWORD): Promise<string> => {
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
    method: 'GET' | 'POST' | 'PATCH' | 'PUT',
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

  const uploadDoc = async (name: string, purpose: 'PURCHASE_DOCUMENT' | 'SEAT_CHANGE_EVIDENCE'): Promise<string> => {
    const declared = await apiJson<{
      data: { document: { id: string }; upload: { url: string; headers: Record<string, string> } };
    }>(itToken, 'POST', '/documents', {
      fileName: name,
      contentType: 'application/pdf',
      sizeBytes: MINIMAL_PDF.length,
      purpose,
    });
    expect(declared.status).toBe(201);
    const putRes = await fetch(declared.body.data.upload.url, {
      method: 'PUT',
      headers: declared.body.data.upload.headers,
      body: MINIMAL_PDF,
    });
    expect(putRes.ok).toBe(true);
    const done = await apiJson(itToken, 'POST', `/documents/${declared.body.data.document.id}/complete`);
    expect(done.status).toBe(200);
    return declared.body.data.document.id;
  };

  const createSubmittedInvoice = async (number: string, year: number, month: number): Promise<string> => {
    const mm = String(month).padStart(2, '0');
    const lastDay = String(new Date(Date.UTC(year, month, 0)).getUTCDate()).padStart(2, '0');
    const docId = await uploadDoc(`${number}.pdf`, 'PURCHASE_DOCUMENT');
    const created = await apiJson<{ data: { id: string } }>(itToken, 'POST', '/purchase-invoices/subscription', {
      subscriptionId,
      vendorInvoiceNumber: number,
      issuedOn: `${year}-${mm}-${lastDay}`,
      servicePeriodMonth: `${year}-${mm}`,
      quantity: 6,
      unitPriceOriginal: { amount: '313000', currency: 'VND' },
      netAmount: { amount: String(6 * 313000) },
      paymentSource: 'COMPANY_CARD',
      documentIds: [docId],
    });
    expect(created.status).toBe(201);
    return created.body.data.id;
  };

  beforeAll(async () => {
    today = businessDateAt(new Date(), 'Asia/Ho_Chi_Minh');
    await seedStorage.start();
    const outboxKeyId = 'test';
    const outboxKey = Buffer.alloc(32, 0x5a).toString('base64');
    ctx = await createHttpTestApp({
      providerOverrides: [...seedSweeperOverrides, seedStorage.override],
      env: {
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
          { ...INSTALLATION, environment: 'LOCAL_TEST', operatorReference: 'TEST-TASK-8' },
          SEED_PASSWORD,
          INSTALLATION_OPTIONS,
        );
    } finally {
      await install.close();
    }

    demoAccounts = demo.get(DemoAccountsApi);
    const facts = await demoAccounts.inspect();
    if (!facts) throw new Error('Installation facts missing');
    organizationId = facts.organizationId;

    const saToken = await login(INSTALLATION.loginEmail, SEED_PASSWORD);
    const dept = await apiJson<{ data: { id: string } }>(saToken, 'POST', '/departments', {
      code: 'ENG',
      name: 'Phòng Kỹ thuật',
      function: 'Phát triển sản phẩm phần mềm.',
    });
    expect(dept.status).toBe(201);
    const deptId = dept.body.data.id;

    const makeEmp = async (code: string, name: string, email: string) => {
      const res = await apiJson<{ data: { id: string } }>(saToken, 'POST', '/employees', {
        employeeCode: code,
        fullName: name,
        workEmail: email,
        employmentType: 'STAFF',
        hireDate: '2024-01-01',
        departmentCode: 'ENG',
      });
      expect(res.status).toBe(201);
      return res.body.data.id;
    };

    finEmployeeId = await makeEmp('NV-FIN1', 'Trịnh Phúc', 'fin@saoviet.example');
    ceoEmployeeId = await makeEmp('NV-CEO', 'Nguyễn An', 'ceo@saoviet.example');
    itEmployeeId = await makeEmp('NV-ITA1', 'Lý Quân', 'it1@saoviet.example');
    const it2EmployeeId = await makeEmp('NV-ITA2', 'Mai Rạng', 'it2@saoviet.example');

    const createdAccounts = await demoAccounts.create(
      organizationId,
      [
        { employeeCode: 'NV-FIN1', loginEmail: 'fin@saoviet.example', initialRole: 'FINANCE' },
        { employeeCode: 'NV-CEO', loginEmail: 'ceo@saoviet.example', initialRole: 'EMPLOYEE' },
        { employeeCode: 'NV-ITA1', loginEmail: 'it1@saoviet.example', initialRole: 'IT_ADMIN' },
        { employeeCode: 'NV-ITA2', loginEmail: 'it2@saoviet.example', initialRole: 'IT_ADMIN' },
      ],
      DEMO_PASSWORD,
      ATTRIBUTION,
    );
    finAppUserId = createdAccounts.find((a) => a.employeeCode === 'NV-FIN1')!.appUserId!;

    finToken = await login('fin@saoviet.example');
    itToken = await login('it1@saoviet.example');

    const cc = await apiJson<{ data: { id: string } }>(finToken, 'POST', '/cost-centers', {
      code: 'CC-ENG',
      name: 'Kỹ thuật',
      kind: 'UNIT',
      departmentId: deptId,
    });
    expect(cc.status).toBe(201);
    costCenterId = cc.body.data.id;

    const groups = await apiJson<{ data: { items: Array<{ id: string }> } }>(itToken, 'GET', '/functional-groups');
    const appRes = await apiJson<{ data: { id: string } }>(itToken, 'POST', '/applications', {
      name: 'Microsoft 365',
      vendorName: 'Microsoft',
      functionalGroupId: groups.body.data.items[0].id,
      dataSensitivity: 'HIGH',
      plan: {
        name: 'Business Standard',
        provisioningType: 'K2',
        tier: 'Business Standard',
        controlLevel: 'FULL',
        sharingPolicy: 'NOT_ALLOWED',
        referencePrice: { amount: '313000', currency: 'VND' },
        referenceCommitmentMonths: 1,
      },
    });
    expect(appRes.status).toBe(201);

    const plansRes = await apiJson<{ data: { items: Array<{ id: string }> } }>(
      itToken,
      'GET',
      `/plans?applicationId=${appRes.body.data.id}`,
    );
    const planId = plansRes.body.data.items[0].id;

    const wsProfile = await apiJson(itToken, 'PUT', `/plans/${planId}/workspace-profile`, {
      primaryOwnerEmployeeId: itEmployeeId,
      members: [
        { employeeId: itEmployeeId, role: 'OWNER' },
        { employeeId: it2EmployeeId, role: 'ADMIN' },
      ],
      ownerAccountEmail: 'it-m365@saoviet.example',
    });
    expect(wsProfile.status).toBe(200);

    const sub = await apiJson<{ data: { id: string } }>(itToken, 'POST', '/subscriptions', {
      billingCycle: 'MONTHLY',
      commitmentTermMonths: 1,
      startDate: '2025-01-01',
      endDate: `${today.slice(0, 4)}-12-31`,
      autoRenew: true,
      allowsMidTermReduction: false,
      noticePeriodDays: 30,
      lines: [{ planId, monthlyUnitPrice: { amount: '313000', currency: 'VND' }, quantity: 6 }],
    });
    expect(sub.status).toBe(201);
    subscriptionId = sub.body.data.id;

    const subDetail = await apiJson<{ data: { lines: Array<{ id: string }> } }>(
      itToken,
      'GET',
      `/subscriptions/${subscriptionId}`,
    );
    subscriptionLineId = subDetail.body.data.lines[0].id;
  }, 180_000);

  afterAll(async () => {
    await demo?.close();
    await ctx?.close();
    await seedStorage.stop();
  });

  it('records historical seats idempotently (including next-month shift), validates inputs, and VD-7H4 rejects closed-month seat correction via API', async () => {
    const written = await demoAccounts.recordSeatHistory(
      organizationId,
      {
        subscriptionLineId,
        steps: [
          { effectiveOn: '2025-06-01', delta: 2 },
          { effectiveOn: '2026-12-01', delta: 3 },
        ],
        recordedByEmployeeId: itEmployeeId,
      },
      ATTRIBUTION,
    );
    expect(written).toBe(2);

    const ledgerApi = ctx.app.get(SeatLedgerApi, { strict: false });
    const seats = await ledgerApi.seatsOnDays([subscriptionLineId], '2025-01-31', '2026-12-01');
    const byDay = seats.get(subscriptionLineId)!;
    expect(byDay.get('2025-01-31')).toBe(6);
    expect(byDay.get('2025-06-01')).toBe(8);
    expect(byDay.get('2026-11-30')).toBe(8);
    expect(byDay.get('2026-12-01')).toBe(11);

    // Same steps rerun -> 0
    expect(
      await demoAccounts.recordSeatHistory(
        organizationId,
        {
          subscriptionLineId,
          steps: [
            { effectiveOn: '2025-06-01', delta: 2 },
            { effectiveOn: '2026-12-01', delta: 3 },
          ],
          recordedByEmployeeId: itEmployeeId,
        },
        ATTRIBUTION,
      ),
    ).toBe(0);

    // Shifted steps (as if rerun in a later month) -> also 0, seats unchanged
    expect(
      await demoAccounts.recordSeatHistory(
        organizationId,
        {
          subscriptionLineId,
          steps: [{ effectiveOn: '2026-12-15', delta: 4 }],
          recordedByEmployeeId: itEmployeeId,
        },
        ATTRIBUTION,
      ),
    ).toBe(0);
    const afterRerun = await ledgerApi.seatsOnDays([subscriptionLineId], '2026-12-31', '2026-12-31');
    expect(afterRerun.get(subscriptionLineId)?.get('2026-12-31')).toBe(11);

    // Validation refusals
    await expect(
      demoAccounts.recordSeatHistory(
        organizationId,
        { subscriptionLineId, steps: [{ effectiveOn: today, delta: 1 }], recordedByEmployeeId: itEmployeeId },
        ATTRIBUTION,
      ),
    ).rejects.toThrow(/before today/i);
    await expect(
      demoAccounts.recordSeatHistory(
        organizationId,
        { subscriptionLineId, steps: [{ effectiveOn: '2025-05-01', delta: 0 }], recordedByEmployeeId: itEmployeeId },
        ATTRIBUTION,
      ),
    ).rejects.toThrow(/positive integer/i);

    // VD-7H4: product HTTP API rejects writing a seat correction into a closed month
    const evidenceDocId = await uploadDoc('seat-evidence.pdf', 'SEAT_CHANGE_EVIDENCE');
    const { rows: lineRows } = await ctx.sql.query<{ updated_at: Date }>(
      `SELECT updated_at FROM subscription_lines WHERE id = $1`,
      [subscriptionLineId],
    );
    const correction = await apiJson<{ error: { code: string } }>(
      itToken,
      'POST',
      `/subscription-lines/${subscriptionLineId}/seat-corrections`,
      {
        delta: 1,
        effectiveOn: '2026-11-15',
        note: 'Thử sửa tháng đã khép',
        evidenceDocumentIds: [evidenceDocId],
        expectedUpdatedAt: lineRows[0].updated_at.toISOString(),
      },
    );
    expect(correction.status).toBe(422);
    expect(correction.body.error.code).toBe('SEAT_LEDGER.EFFECTIVE_IN_CLOSED_MONTH');
  });

  it('records a closed past budget year idempotently, rejects open years, and VD-7H4 rejects past budget cycle via API', async () => {
    const first = await demoAccounts.recordClosedBudgetYear(
      organizationId,
      {
        year: 2025,
        ceilingMinor: 50_000_000n,
        poolReserveMinor: 5_000_000n,
        versions: [{ costCenterId, baseMinor: 20_000_000n, reserveMinor: 2_000_000n }],
        people: {
          preparer: { employeeId: finEmployeeId, hiredOn: '2024-01-01' },
          approver: { employeeId: ceoEmployeeId, hiredOn: '2024-01-01' },
        },
      },
      ATTRIBUTION,
    );
    expect(first).toBe('RECORDED');

    const cycle = await apiJson<{
      data: { status: string; annualCeiling: { amount: string }; sharedPoolReserve: { amount: string } };
    }>(finToken, 'GET', '/budget-cycles/2025');
    expect(cycle.status).toBe(200);
    expect(cycle.body.data.status).toBe('LOCKED');
    expect(cycle.body.data.annualCeiling.amount).toBe('50000000');
    expect(cycle.body.data.sharedPoolReserve.amount).toBe('5000000');

    const summary = await apiJson<{
      data: { totals: Record<string, { base: { amount: string }; reserve: { amount: string } }> };
    }>(finToken, 'GET', '/budgets/summary?year=2025');
    expect(summary.status).toBe(200);
    expect(summary.body.data.totals.VND.base.amount).toBe('20000000');
    expect(summary.body.data.totals.VND.reserve.amount).toBe('2000000');

    // Second call returns PRESENT
    const second = await demoAccounts.recordClosedBudgetYear(
      organizationId,
      {
        year: 2025,
        ceilingMinor: 50_000_000n,
        poolReserveMinor: 5_000_000n,
        versions: [{ costCenterId, baseMinor: 20_000_000n, reserveMinor: 2_000_000n }],
        people: {
          preparer: { employeeId: finEmployeeId, hiredOn: '2024-01-01' },
          approver: { employeeId: ceoEmployeeId, hiredOn: '2024-01-01' },
        },
      },
      ATTRIBUTION,
    );
    expect(second).toBe('PRESENT');

    // Rejects open year
    await expect(
      demoAccounts.recordClosedBudgetYear(
        organizationId,
        {
          year: Number(today.slice(0, 4)),
          ceilingMinor: 50_000_000n,
          poolReserveMinor: 5_000_000n,
          versions: [],
          people: {
            preparer: { employeeId: finEmployeeId, hiredOn: '2024-01-01' },
            approver: { employeeId: ceoEmployeeId, hiredOn: '2024-01-01' },
          },
        },
        ATTRIBUTION,
      ),
    ).rejects.toThrow(/before current year/i);

    // VD-7H4: product HTTP API rejects creating a budget cycle for a past year
    const pastCycle = await apiJson<{ error: { code: string } }>(finToken, 'POST', '/budget-cycles', {
      year: 2026,
      submissionDeadline: '2025-12-15',
      decisionDeadline: '2025-12-22',
      annualCeiling: { amount: '50000000' },
      sharedPoolReserve: { amount: '5000000' },
    });
    expect(pastCycle.status).toBe(422);
    expect(pastCycle.body.error.code).toBe('BUDGET.CYCLE_YEAR_PAST');
  });

  it('VD-7H11 (step 4b): issues 25 quiet signing codes without consuming API 20/hour quota, and confirms one invoice end-to-end', async () => {
    const signer = { employeeId: finEmployeeId, appUserId: finAppUserId, sentTo: 'fin@saoviet.example' };
    for (let i = 0; i < 25; i++) {
      const issued = await demoAccounts.issueQuietSigningCode(organizationId, randomUUID(), signer);
      expect(issued.code).toMatch(/^\d{6}$/);
    }

    // Create 21 submitted invoices (2025-01..2026-09) and confirm API still issues 20 codes and blocks the 21st.
    const invoiceIds: string[] = [];
    for (let idx = 0; idx < 21; idx++) {
      const year = 2025 + Math.floor(idx / 12);
      const month = (idx % 12) + 1;
      invoiceIds.push(await createSubmittedInvoice(`T8-INV-${idx + 1}`, year, month));
    }

    for (let idx = 0; idx < 20; idx++) {
      const res = await apiJson(finToken, 'POST', `/purchase-invoices/${invoiceIds[idx]}/confirmation-challenges`);
      expect(res.status).toBe(201);
    }
    const twentyFirst = await apiJson(finToken, 'POST', `/purchase-invoices/${invoiceIds[20]}/confirmation-challenges`);
    expect(twentyFirst.status).toBe(429);

    // Confirm the 21st invoice using a quiet code (proves pepper + bindingOf work end-to-end against real API)
    const quiet = await demoAccounts.issueQuietSigningCode(organizationId, invoiceIds[20], signer);
    const confirmed = await apiJson<{ data: { state: string } }>(
      finToken,
      'POST',
      `/purchase-invoices/${invoiceIds[20]}/confirmation`,
      {
        challengeId: quiet.challengeId,
        code: quiet.code,
        statementAccepted: true,
        statementVersion: quiet.statementVersion,
      },
    );
    expect(confirmed.status).toBe(201);
    expect(confirmed.body.data.state).toBe('CONFIRMED');
  }, 120_000);
});
