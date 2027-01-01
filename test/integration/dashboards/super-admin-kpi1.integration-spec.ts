import { Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { SeatMonthService } from '../../../src/modules/budgets/seat-month/seat-month.service';
import { OrganizationApi } from '../../../src/modules/organization/public/organization.api';
import { InvoiceHarness } from '../../support/invoice-harness';
import { pretendBusinessToday } from '../../support/pretend-today';
import { lineWorld } from '../../support/w3-lines-world';

const h = new InvoiceHarness();
const M = 1_000_000;

interface SuperAdminOverviewWire {
  kpi1: {
    year: number;
    ratioBp: number | null;
    departmentMinor: string;
    withoutCostCenterMinor: string;
    poolMinor: string;
  } | null;
}

interface SummaryWire {
  year: number;
  totals: Record<string, { spent: { amount: string } }>;
  seatMonthsWithoutCostCenter: { amount: string } | null;
  sharedPoolUnallocated: { amount: string } | null;
}

describe('Super Admin KPI-1 matches Budget summary split (integration, real PostgreSQL; VD-I6)', () => {
  beforeAll(async () => {
    await h.start();
    await h.withApprover();
  }, 240000);

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await h.stop();
  }, 120000);

  it('VD-I6: computes ratioBp and P/C/K consistent with GET /budgets/summary, and returns null ratioBp for an empty year', async () => {
    const month = `${h.year}-11-01`;
    // Populate P = 92M (department spent), C = 2M (seat-month on bare department without Cost Center), K = 6M (pool idle seats).
    const unit = await h.departmentWithHead('KPI1-D');
    await h.budgetFor(unit, { total: 150 * M, spent: 92 * M });

    const bareDept = await h.bareDepartment();
    const runner = h.ctx.app.get(TransactionRunner, { strict: false });
    const organization = h.ctx.app.get(OrganizationApi, { strict: false });
    const noCcEmp = await runner.run((tx) =>
      organization.createEmployeeWithPlacement(tx, {
        organizationId: h.seed.organizationId,
        employeeCode: 'KPI1-NOCC',
        fullName: 'No Cost Center Holder',
        employmentType: 'STAFF',
        hireDate: month,
        memberSince: month,
        departmentId: bareDept.id,
        jobTitle: null,
      }),
    );

    const world = await lineWorld(h.ctx.sql);
    const { vendorId, workspaceId } = await world.vendor('KPI1 Vendor');

    const noCcPlan = await world.plan(vendorId, 'KPI1 NoCC Plan');
    const noCcSub = await world.period(noCcPlan, workspaceId, {
      quantity: 4,
      startDate: month,
      endDate: `${h.year + 1}-10-31`,
    });
    const noCcLine = await world.line(noCcSub, workspaceId, noCcPlan, { ledgerOpenedOn: month });
    await world.adjust(noCcLine, month, 4);
    await h.ctx.sql.query(`UPDATE subscription_lines SET monthly_unit_price_minor = $2 WHERE id = $1`, [
      noCcLine,
      2 * M,
    ]);
    await h.ctx.sql.query(
      `INSERT INTO license_assignments (id, organization_id, kind, source, plan_id, subscription_id, employee_id,
         account_identifier, normalized_account_identifier, valid_from, valid_from_basis, created_by_app_user_id, granted_on)
       VALUES ($1, $2, 'PERSONAL', 'REQUEST', $3, $4, $5, 'nocc@acme.vn', 'nocc@acme.vn', $6::date, 'ACTUAL', $7, $6::date)`,
      [randomUUID(), h.seed.organizationId, noCcPlan, noCcSub, noCcEmp.id, month, h.it1.appUserId],
    );

    await h.ctx.app.get(SeatMonthService, { strict: false }).chargeMonth(month);

    const clock = pretendBusinessToday(h.ctx.app, `${h.year}-12-01`);
    const dashboardRes = await request(h.server())
      .get('/api/v1/dashboards/super-admin')
      .set('Authorization', `Bearer ${h.admin}`)
      .expect(200);
    const summaryRes = await request(h.server())
      .get(`/api/v1/budgets/summary?year=${h.year}`)
      .set(h.as(h.finance))
      .expect(200);
    clock.mockRestore();

    const kpi1 = h.dataOf<SuperAdminOverviewWire>(dashboardRes).kpi1;
    const summary = h.dataOf<SummaryWire>(summaryRes);

    expect(kpi1).toEqual({
      year: h.year,
      ratioBp: 9200,
      departmentMinor: '92000000',
      withoutCostCenterMinor: '2000000',
      poolMinor: '6000000',
    });
    expect(kpi1?.departmentMinor).toBe(summary.totals[h.reporting].spent.amount);
    expect(kpi1?.withoutCostCenterMinor).toBe(summary.seatMonthsWithoutCostCenter?.amount);
    expect(kpi1?.poolMinor).toBe(summary.sharedPoolUnallocated?.amount);

    // Empty year -> denominator is 0 -> ratioBp is null.
    const spy = pretendBusinessToday(h.ctx.app, `${h.year + 5}-06-15`);
    try {
      const emptyRes = await request(h.server())
        .get('/api/v1/dashboards/super-admin')
        .set('Authorization', `Bearer ${h.admin}`)
        .expect(200);
      expect(h.dataOf<SuperAdminOverviewWire>(emptyRes).kpi1).toEqual({
        year: h.year + 5,
        ratioBp: null,
        departmentMinor: '0',
        withoutCostCenterMinor: '0',
        poolMinor: '0',
      });
    } finally {
      spy.mockRestore();
    }
  });

  it('returns kpi1: null with HTTP 200 and logs a warning when a budget row uses a non-reporting currency', async () => {
    const unit = await h.departmentWithHead('KPI1-FX');
    const year = h.year + 6;
    await h.ctx.sql.query(
      `INSERT INTO budget_commitments
         (id, organization_id, request_id, cost_center_id, year, amount_minor, currency, state, unattached_reason, applied_minor)
       VALUES ($1, $2, $3, $4, $5, 100000, 'USD', 'HELD', 'NO_BUDGET', 0)`,
      [randomUUID(), h.seed.organizationId, await h.fixtureRequestId(), unit.department.unitId, year],
    );

    const warnSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const spy = pretendBusinessToday(h.ctx.app, `${year}-06-15`);
    try {
      const res = await request(h.server())
        .get('/api/v1/dashboards/super-admin')
        .set('Authorization', `Bearer ${h.admin}`)
        .expect(200);
      expect(h.dataOf<SuperAdminOverviewWire>(res).kpi1).toBeNull();
      expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('non-reporting'));
    } finally {
      spy.mockRestore();
      warnSpy.mockRestore();
    }
  });

  it('returns kpi1: null with HTTP 200 and logs warn when a year already has a VND cycle and one USD row', async () => {
    const unit = await h.departmentWithHead('KPI1-CYC-FX');
    const year = h.year + 7;
    await h.openedCycle(year);
    await h.ctx.sql.query(
      `INSERT INTO budget_commitments
         (id, organization_id, request_id, cost_center_id, year, amount_minor, currency, state, unattached_reason, applied_minor)
       VALUES ($1, $2, $3, $4, $5, 100000, 'USD', 'HELD', 'NO_BUDGET', 0)`,
      [randomUUID(), h.seed.organizationId, await h.fixtureRequestId(), unit.department.unitId, year],
    );

    const warnSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const spy = pretendBusinessToday(h.ctx.app, `${year}-06-15`);
    try {
      const res = await request(h.server())
        .get('/api/v1/dashboards/super-admin')
        .set('Authorization', `Bearer ${h.admin}`)
        .expect(200);
      expect(h.dataOf<SuperAdminOverviewWire>(res).kpi1).toBeNull();
      expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('non-reporting'));
    } finally {
      spy.mockRestore();
      warnSpy.mockRestore();
    }
  });

  it('returns kpi1: null with HTTP 200 and logs warn when a year has both VND and USD rows', async () => {
    const unitVnd = await h.departmentWithHead('KPI1-MIX-VND');
    const unitUsd = await h.departmentWithHead('KPI1-MIX-USD');
    const year = h.year + 8;
    await h.openedCycle(year);
    await h.ctx.sql.query(
      `INSERT INTO budget_commitments
         (id, organization_id, request_id, cost_center_id, year, amount_minor, currency, state, unattached_reason, applied_minor)
       VALUES
         ($1, $2, $3, $4, $5, 200000, 'VND', 'HELD', 'NO_BUDGET', 0),
         ($6, $2, $7, $8, $5, 100000, 'USD', 'HELD', 'NO_BUDGET', 0)`,
      [
        randomUUID(),
        h.seed.organizationId,
        await h.fixtureRequestId(),
        unitVnd.department.unitId,
        year,
        randomUUID(),
        await h.fixtureRequestId(),
        unitUsd.department.unitId,
      ],
    );

    const warnSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const spy = pretendBusinessToday(h.ctx.app, `${year}-06-15`);
    try {
      const res = await request(h.server())
        .get('/api/v1/dashboards/super-admin')
        .set('Authorization', `Bearer ${h.admin}`)
        .expect(200);
      expect(h.dataOf<SuperAdminOverviewWire>(res).kpi1).toBeNull();
      expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('mixed'));
    } finally {
      spy.mockRestore();
      warnSpy.mockRestore();
    }
  });
});
