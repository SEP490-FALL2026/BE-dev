import request from 'supertest';
import { pretendBusinessToday } from '../../support/pretend-today';
import { RenewalHarness } from '../../support/renewal-harness';

interface MyRightWire {
  assignmentId: string;
  status: string;
  suspendedByVendor: boolean;
}

interface AssignmentWire {
  id: string;
  subscriptionId: string | null;
  suspendedByVendor: boolean;
}

interface ToolInUseWire {
  assignmentId: string;
  suspendedByVendor: boolean;
}

/**
 * SPEC N7 (VD-N7a, VD-N7b): `suspendedByVendor` derived on read across `meSoftwareRightList`, `licenseAssignmentList`,
 * and `departmentToolsInUse` on real PostgreSQL.
 */
describe('vendor suspension label on read routes (integration, real PostgreSQL, N7)', () => {
  const h = new RenewalHarness();

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
  }, 240_000);

  afterEach(() => jest.restoreAllMocks());

  afterAll(async () => {
    await h.stop();
  });

  it('VD-N7a & VD-N7b: false on renewalDate, true the day after with status ACTIVE unchanged across all 3 routes, and false again after late renewal', async () => {
    const an = await h.account('N7-AN', await h.person('N7-AN'), 'EMPLOYEE');
    const subscriptionId = await h.subscription(5, 'K2');
    const k5PlanId = await h.plan('K5');

    await h.ctx.sql.query(
      `UPDATE subscriptions
          SET kind = 'TERM',
              status = 'ACTIVE',
              auto_renew = false,
              billing_cycle = 'ANNUAL',
              commitment_term_months = 12,
              start_date = '2025-10-01',
              end_date = '2026-09-30',
              renewal_date = '2026-09-30',
              notice_deadline = '2026-09-01',
              responsible_it_admin_employee_id = $2
        WHERE id = $1`,
      [subscriptionId, h.it1.employeeId],
    );

    const { rows: planRows } = await h.ctx.sql.query<{ plan_id: string }>(
      `SELECT plan_id FROM subscriptions WHERE id = $1`,
      [subscriptionId],
    );
    const planId = planRows[0].plan_id;

    const { rows: seatRows } = await h.ctx.sql.query<{ id: string }>(
      `INSERT INTO license_assignments (
         id, organization_id, kind, source, plan_id, subscription_id, employee_id,
         account_identifier, normalized_account_identifier, valid_from, valid_from_basis, created_by_app_user_id
       )
       VALUES (
         gen_random_uuid(), $1, 'PERSONAL', 'REQUEST', $2, $3, $4,
         'an.n7@company.test', 'an.n7@company.test', '2026-01-05', 'ACTUAL', $5
       )
       RETURNING id`,
      [h.seed.organizationId, planId, subscriptionId, an.employeeId, h.it1.appUserId],
    );
    const seatId = seatRows[0].id;

    const { rows: k5Rows } = await h.ctx.sql.query<{ id: string }>(
      `INSERT INTO license_assignments (
         id, organization_id, kind, source, plan_id, subscription_id, employee_id,
         account_identifier, normalized_account_identifier, valid_from, valid_from_basis, created_by_app_user_id
       )
       VALUES (
         gen_random_uuid(), $1, 'PERSONAL', 'REQUEST', $2, NULL, $3,
         'an.k5@company.test', 'an.k5@company.test', '2026-01-05', 'ACTUAL', $4
       )
       RETURNING id`,
      [h.seed.organizationId, k5PlanId, an.employeeId, h.it1.appUserId],
    );
    const k5SeatId = k5Rows[0].id;

    const readAllThree = async () => {
      const meRes = await request(h.server()).get('/api/v1/me/software-rights?pageSize=100').set(h.as(an)).expect(200);
      const listRes = await request(h.server())
        .get(`/api/v1/license-assignments?employeeId=${an.employeeId}&pageSize=100`)
        .set(h.as(h.it1))
        .expect(200);
      const deptRes = await request(h.server())
        .get(`/api/v1/departments/${h.seed.departmentId}/tools-in-use?pageSize=100`)
        .set(h.as(h.it1))
        .expect(200);

      return {
        me: h.dataOf<{ items: MyRightWire[] }>(meRes).items,
        list: h.dataOf<{ items: AssignmentWire[] }>(listRes).items,
        dept: h.dataOf<{ items: ToolInUseWire[] }>(deptRes).items,
      };
    };

    // VD-N7a (1): ngày đúng hạn gia hạn 30/09 -> false trên cả 3 route.
    pretendBusinessToday(h.ctx.app, '2026-09-30');
    const onDueDay = await readAllThree();
    expect(onDueDay.me.find((r) => r.assignmentId === seatId)).toMatchObject({
      status: 'ACTIVE',
      suspendedByVendor: false,
    });
    expect(onDueDay.list.find((r) => r.id === seatId)).toMatchObject({ suspendedByVendor: false });
    expect(onDueDay.dept.find((r) => r.assignmentId === seatId)).toMatchObject({ suspendedByVendor: false });

    // VD-N7a (2): sang ngày sau hạn gia hạn 01/10 -> true trên cả 3 route, status vẫn ACTIVE; quyền K5 không thuê bao luôn false.
    pretendBusinessToday(h.ctx.app, '2026-10-01');
    const afterDueDay = await readAllThree();
    expect(afterDueDay.me.find((r) => r.assignmentId === seatId)).toMatchObject({
      status: 'ACTIVE',
      suspendedByVendor: true,
    });
    expect(afterDueDay.me.find((r) => r.assignmentId === k5SeatId)).toMatchObject({
      status: 'ACTIVE',
      suspendedByVendor: false,
    });
    expect(afterDueDay.list.find((r) => r.id === seatId)).toMatchObject({ suspendedByVendor: true });
    expect(afterDueDay.list.find((r) => r.id === k5SeatId)).toMatchObject({ suspendedByVendor: false });
    expect(afterDueDay.dept.find((r) => r.assignmentId === seatId)).toMatchObject({ suspendedByVendor: true });
    expect(afterDueDay.dept.find((r) => r.assignmentId === k5SeatId)).toMatchObject({ suspendedByVendor: false });

    // VD-N7b: IT ghi gia hạn trễ -> nhãn suspendedByVendor trở về false trên cả 3 route.
    const renewed = await h.propose({
      subscriptionId,
      choice: 'RENEW',
      proposedQuantity: 5,
      outcome: 'AS_DECIDED',
      nextPeriod: {
        billingCycle: 'ANNUAL',
        purchasedQuantity: 5,
        unitPrice: { amount: '1000000', currency: 'VND' },
        autoRenew: false,
        allowsMidTermReduction: false,
        startDate: '2026-10-01',
        endDate: '2027-09-30',
        renewalDate: '2027-09-30',
        noticeDeadline: '2027-09-01',
      },
    });
    expect(renewed.status).toBe(201);

    const afterLateRenewal = await readAllThree();
    expect(afterLateRenewal.me.length).toBeGreaterThan(0);
    expect(afterLateRenewal.list.length).toBeGreaterThan(0);
    expect(afterLateRenewal.dept.length).toBeGreaterThan(0);
    for (const item of afterLateRenewal.me) expect(item.suspendedByVendor).toBe(false);
    for (const item of afterLateRenewal.list) expect(item.suspendedByVendor).toBe(false);
    for (const item of afterLateRenewal.dept) expect(item.suspendedByVendor).toBe(false);
  });

  it('VD-N7c (integration): TERM ACTIVE subscription with auto_renew = true past renewalDate without next period or outcome returns suspendedByVendor false across all 3 routes', async () => {
    const binh = await h.account('N7-BINH', await h.person('N7-BINH'), 'EMPLOYEE');
    const subscriptionId = await h.subscription(5, 'K2');

    await h.ctx.sql.query(
      `UPDATE subscriptions
          SET kind = 'TERM',
              status = 'ACTIVE',
              auto_renew = true,
              billing_cycle = 'ANNUAL',
              commitment_term_months = 12,
              start_date = '2025-10-01',
              end_date = '2026-09-30',
              renewal_date = '2026-09-30',
              notice_deadline = '2026-09-01',
              responsible_it_admin_employee_id = $2
        WHERE id = $1`,
      [subscriptionId, h.it1.employeeId],
    );

    const { rows: planRows } = await h.ctx.sql.query<{ plan_id: string }>(
      `SELECT plan_id FROM subscriptions WHERE id = $1`,
      [subscriptionId],
    );
    const { rows: seatRows } = await h.ctx.sql.query<{ id: string }>(
      `INSERT INTO license_assignments (
         id, organization_id, kind, source, plan_id, subscription_id, employee_id,
         account_identifier, normalized_account_identifier, valid_from, valid_from_basis, created_by_app_user_id
       )
       VALUES (
         gen_random_uuid(), $1, 'PERSONAL', 'REQUEST', $2, $3, $4,
         'binh.n7@company.test', 'binh.n7@company.test', '2026-01-05', 'ACTUAL', $5
       )
       RETURNING id`,
      [h.seed.organizationId, planRows[0].plan_id, subscriptionId, binh.employeeId, h.it1.appUserId],
    );
    const seatId = seatRows[0].id;

    pretendBusinessToday(h.ctx.app, '2026-10-01');

    const meRes = await request(h.server()).get('/api/v1/me/software-rights?pageSize=100').set(h.as(binh)).expect(200);
    const listRes = await request(h.server())
      .get(`/api/v1/license-assignments?employeeId=${binh.employeeId}&pageSize=100`)
      .set(h.as(h.it1))
      .expect(200);
    const deptRes = await request(h.server())
      .get(`/api/v1/departments/${h.seed.departmentId}/tools-in-use?pageSize=100`)
      .set(h.as(h.it1))
      .expect(200);

    expect(h.dataOf<{ items: MyRightWire[] }>(meRes).items.find((r) => r.assignmentId === seatId)).toMatchObject({
      status: 'ACTIVE',
      suspendedByVendor: false,
    });
    expect(h.dataOf<{ items: AssignmentWire[] }>(listRes).items.find((r) => r.id === seatId)).toMatchObject({
      suspendedByVendor: false,
    });
    expect(h.dataOf<{ items: ToolInUseWire[] }>(deptRes).items.find((r) => r.assignmentId === seatId)).toMatchObject({
      suspendedByVendor: false,
    });
  });
});
