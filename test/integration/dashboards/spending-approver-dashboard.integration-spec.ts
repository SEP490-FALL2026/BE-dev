import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { addDays } from '../../../src/core/business-date';
import { workingDaysBetween } from '../../../src/core/working-days';
import { declareApplication, declarePlan } from '../../support/builders/catalog.builder';
import { DashboardHarness } from '../../support/dashboard-harness';
import { pretendBusinessToday } from '../../support/pretend-today';

const h = new DashboardHarness();

describe('spending approver dashboard (integration, real PostgreSQL, VD-J2)', () => {
  beforeAll(async () => {
    await h.start();
  }, 120000);

  afterAll(async () => {
    await h.stop();
  });

  it('VD-J2: counts caller spend approvals, overdue steps, this-year total, SENT budget versions, and AT_SOURCE links', async () => {
    const pinnedToday = '2026-07-15'; // Wednesday so 2 working days prior lands cleanly on a weekday.
    const spy = pretendBusinessToday(h.ctx.app, pinnedToday);
    try {
      const dept = await h.departmentWithHead('P-J2');
      const approver1 = await h.employeeIn(dept.department, 'SA-J2-1');
      await h.setRole('SPENDING_APPROVER', approver1);
      const approver2 = await h.employeeIn(dept.department, 'SA-J2-2');
      const requester = await h.employeeIn(dept.department, 'REQ-J2-1', ['EMPLOYEE']);

      const appId = await declareApplication(h.ctx, h.it1.accessToken, {
        name: h.unique('App J2'),
        kind: 'SAAS',
        vendorName: h.unique('Vendor J2'),
        dataSensitivity: 'LOW',
        communication: { personToPersonMessaging: false, callsOrMeetings: false, mailbox: false },
      });
      const planId = await declarePlan(h.ctx, h.it1.accessToken, {
        applicationId: appId,
        name: 'Plan J2',
        provisioningType: 'K2',
        pricingModel: 'PER_SEAT',
        controlLevel: 'FULL',
      });

      const today = pinnedToday;
      const currentYear = Number(today.slice(0, 4));
      const { rows: ccRows } = await h.ctx.sql.query<{ id: string }>(
        `SELECT id FROM cost_centers WHERE department_id = $1 AND status = 'ACTIVE'`,
        [dept.department.id],
      );
      const cc = ccRows[0];

      const insertReq = async (opts: {
        assignee: string;
        amountMinor: string | null;
        nextYearMinor: string | null;
        createdAt: string;
        assignedAt?: string;
        slaWorkingDays?: number;
      }): Promise<string> => {
        const reqId = randomUUID();
        const priced = opts.amountMinor !== null;
        await h.ctx.sql.query(
          `INSERT INTO access_requests (
             id, organization_id, type, branch, state, plan_id, requester_employee_id, department_id, cost_center_id,
             business_reason, policy, pricing_status, unit_price_minor, billing_cycle, price_missing_reason,
             budget_year, amount_minor, amount_currency, next_year_amount_minor, submitted_at, created_by_app_user_id
           )
           VALUES (
             $1, $2, 'GRANT', 'PAID_IN_CATALOG', 'AWAITING_SPEND_DECISION', $3, $4, $5, $6,
             'Reason', '{"steps":["NEED","SPEND_APPROVAL"]}'::jsonb, $7::"AccessRequestPricingStatus", $8, $9::"BillingCycle", $10,
             $11, $12, $13, $14, $15, $16
           )`,
          [
            reqId,
            h.seed.organizationId,
            planId,
            requester.employeeId,
            dept.department.id,
            cc.id,
            priced ? 'PRICED' : 'MISSING',
            priced ? opts.amountMinor : null,
            priced ? 'MONTHLY' : null,
            priced ? null : 'NO_PRICED_SUBSCRIPTION',
            currentYear,
            opts.amountMinor,
            priced ? 'VND' : null,
            opts.nextYearMinor,
            opts.createdAt,
            requester.account.appUserId,
          ],
        );
        await h.ctx.sql.query(
          `INSERT INTO access_request_steps (id, request_id, kind, sequence, state, assignee_employee_id, routing_row, sla_working_days, created_at, assigned_at)
           VALUES ($1, $2, 'SPEND_APPROVAL', 2, 'PENDING', $3, 9, $6, $4, $5)`,
          [
            randomUUID(),
            reqId,
            opts.assignee,
            opts.createdAt,
            opts.assignedAt ?? opts.createdAt,
            opts.slaWorkingDays ?? 2,
          ],
        );
        return reqId;
      };

      // Pick a creation date exactly 2 working days before today so reqB has dueOn === today (NOT overdue).
      let dueTodayCreatedOn = today;
      for (let offset = 1; offset <= 10; offset += 1) {
        const candidate = addDays(today, -offset);
        if (workingDaysBetween(candidate, today, new Set()) === 2) {
          dueTodayCreatedOn = candidate;
          break;
        }
      }

      // 3 requests for approver1:
      // - A (overdue, 1.2M + 300k next year), assigned LATER than B so createdAt order !== assignedAt order.
      // - B (due today: createdAt 2 working days ago with 2 SLA working days -> NOT overdue, 800k).
      // - C (not overdue, null price, assigned EARLIEST so assignedAt order is [C, B, A] vs createdAt order [A, B, C]).
      const reqA = await insertReq({
        assignee: approver1.employeeId,
        amountMinor: '1200000',
        nextYearMinor: '300000',
        createdAt: `${addDays(today, -10)}T03:00:00.000Z`,
        assignedAt: `${addDays(today, 1)}T03:00:00.000Z`,
      });
      const reqB = await insertReq({
        assignee: approver1.employeeId,
        amountMinor: '800000',
        nextYearMinor: null,
        createdAt: `${dueTodayCreatedOn}T03:00:00.000Z`,
        assignedAt: `${today}T03:00:00.000Z`,
        slaWorkingDays: 2,
      });
      const reqC = await insertReq({
        assignee: approver1.employeeId,
        amountMinor: null,
        nextYearMinor: null,
        createdAt: `${addDays(today, 1)}T03:00:00.000Z`,
        assignedAt: `${addDays(today, -11)}T03:00:00.000Z`,
      });
      // 1 request for approver2 (must not be counted for approver1)
      await insertReq({
        assignee: approver2.employeeId,
        amountMinor: '5000000',
        nextYearMinor: null,
        createdAt: `${addDays(today, -10)}T03:00:00.000Z`,
      });

      // 2 SENT budget versions across two cost centers (avoids single-SENT-per-CC-year constraint)
      const dept2 = await h.departmentWithHead('P-J2-2');
      const { rows: cc2Rows } = await h.ctx.sql.query<{ id: string }>(
        `SELECT id FROM cost_centers WHERE department_id = $1 AND status = 'ACTIVE'`,
        [dept2.department.id],
      );
      for (const ccId of [cc.id, cc2Rows[0].id]) {
        await h.ctx.sql.query(
          `INSERT INTO budget_versions (id, organization_id, cost_center_id, year, number, kind, state, origin, base_minor, reserve_minor, total_minor, currency, created_by_employee_id, sent_by_employee_id, sent_at)
           VALUES ($1, $2, $3, $4, 1, 'INITIAL', 'SENT', 'BASELINE_NO_PROPOSAL', 10000000, 1000000, 11000000, 'VND', $5, $5, $6::timestamptz)`,
          [randomUUID(), h.seed.organizationId, ccId, currentYear, h.finance.employeeId, `${today}T03:00:00.000Z`],
        );
      }

      const res = await request(h.server())
        .get('/api/v1/dashboards/spending-approver')
        .set(h.as(approver1.account))
        .expect(200);

      const data = h.dataOf<{
        sections: Record<string, unknown>;
        spendApprovalsThisYear: unknown;
        spendApprovalsFirst: Array<{ requestId: string; dueOn: string | null; overdue: boolean }>;
        budgetVersionsFirst: unknown[];
      }>(res);
      expect(data.sections).toEqual({
        spendApprovals: { state: 'COUNTED', count: 3, sourceOperationId: 'spendApprovalList', reason: null },
        spendApprovalsOverdue: { state: 'COUNTED', count: 1, sourceOperationId: 'spendApprovalList', reason: null },
        budgetVersionsAwaitingDecision: {
          state: 'COUNTED',
          count: 2,
          sourceOperationId: 'budgetVersionList',
          reason: null,
        },
        budgetSummary: { state: 'AT_SOURCE', count: null, sourceOperationId: 'budgetSummary', reason: null },
        budgetTable: { state: 'AT_SOURCE', count: null, sourceOperationId: 'budgetTable', reason: null },
        budgetReviewPeriodList: {
          state: 'AT_SOURCE',
          count: null,
          sourceOperationId: 'budgetReviewPeriodList',
          reason: null,
        },
      });
      expect(data.spendApprovalsThisYear).toEqual({ amountMinor: '2000000', currency: 'VND' });
      expect(data.spendApprovalsFirst.map((row) => row.requestId)).toEqual([reqA, reqB, reqC]);
      expect(data.spendApprovalsFirst.find((row) => row.requestId === reqB)).toMatchObject({
        dueOn: today,
        overdue: false,
      });
      expect(data.budgetVersionsFirst).toHaveLength(2);
    } finally {
      spy.mockRestore();
    }
  });
});
