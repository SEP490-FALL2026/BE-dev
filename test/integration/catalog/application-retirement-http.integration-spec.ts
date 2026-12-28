import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import request from 'supertest';
import { PlanRepo } from '../../../src/modules/catalog/plan/plan.repo';
import { AssignmentRepo } from '../../../src/modules/licensing/assignment/assignment.repo';
import { waitForLockWaiters } from '../../support/lock-wait';
import { subscriptionFixtureBody, declarePlan, ensureVendorAdmins } from '../../support/builders/catalog.builder';
import { ProvisioningHarness } from '../../support/provisioning-harness';
import { intakeBodyOf } from '../../support/application-body';

const h = new ProvisioningHarness();

interface Blockers {
  assignments: { assignmentId: string; employeeId: string; employeeCode: string | null; planName: string }[];
  subscriptions: { subscriptionId: string; planId: string; endDate: string | null }[];
}

describe('the retirement of an application over HTTP (integration, real PostgreSQL)', () => {
  let designer: string;
  let a1Employee: string;
  let people: string[];

  const retire = (applicationId: string, account = h.it1) =>
    request(h.server()).post(`/api/v1/applications/${applicationId}/retire`).set(h.as(account));
  const retirement = (applicationId: string, account = h.it1) =>
    request(h.server()).get(`/api/v1/applications/${applicationId}/retirement`).set(h.as(account));
  const applicationOf = async (planId: string): Promise<string> =>
    (await h.ctx.sql.query<{ application_id: string }>(`SELECT application_id FROM plans WHERE id = $1`, [planId]))
      .rows[0].application_id;
  const statusOf = async (applicationId: string): Promise<string> =>
    (
      await h.ctx.sql.query<{ catalog_status: string }>(`SELECT catalog_status FROM applications WHERE id = $1`, [
        applicationId,
      ])
    ).rows[0].catalog_status;
  const taskCount = async (): Promise<number> =>
    Number((await h.ctx.sql.query<{ n: string }>(`SELECT count(*) AS n FROM provisioning_tasks`)).rows[0].n);
  const planIn = (applicationId: string) =>
    declarePlan(h.ctx, h.it1.accessToken, {
      applicationId,
      name: h.unique('Retirement plan'),
      provisioningType: 'K2',
      pricingModel: 'PER_SEAT',
      controlLevel: 'FULL',
    });
  const subscribe = async (planId: string, extra: object) => {
    // A plan that needs admins at the vendor gets the two-person profile an active subscription asks for (X-IT.5).
    await ensureVendorAdmins(h.ctx, planId, h.it1.employeeId);

    return subscribeTo(planId, extra);
  };
  const subscribeTo = async (planId: string, extra: object) =>
    h.dataOf<{ id: string }>(
      await request(h.server())
        .post('/api/v1/subscriptions')
        .set(h.as(h.it1))
        .send(
          subscriptionFixtureBody({
            planId,
            kind: 'TERM',
            purchasedQuantity: 5,
            unitPrice: { amount: '1000000', currency: 'VND' },
            billingCycle: 'MONTHLY',
            commitmentTermMonths: 1,
            startDate: '2025-01-05',
            ...extra,
          }),
        )
        .expect(201),
    ).id;
  const insertAssignment = async (
    employeeId: string,
    planId: string,
    subscriptionId: string | null,
    options: { from?: string; until?: string | null; failed?: boolean; db?: Pick<Client, 'query'> } = {},
  ) => {
    const id = randomUUID();
    const from = options.from ?? '2026-10-01';
    await (options.db ?? h.ctx.sql).query(
      `INSERT INTO license_assignments (id, organization_id, kind, source, plan_id, subscription_id, employee_id,
         account_identifier, normalized_account_identifier, valid_from, valid_from_basis, valid_until, failed_at,
         created_by_app_user_id)
       VALUES ($1, $2, 'PERSONAL', 'REQUEST', $3, $4, $5, $6, $6, $7, 'ACTUAL', $8, $9, $10)`,
      [
        id,
        h.seed.organizationId,
        planId,
        subscriptionId,
        employeeId,
        `${id.slice(0, 8)}@acme.vn`,
        from,
        options.failed ? from : (options.until ?? null),
        options.failed ? new Date() : null,
        randomUUID(),
      ],
    );

    return id;
  };
  /** An application with one K2 plan and a term subscription that ended last year. */
  const cleanApplication = async () => {
    const planId = h.dataOf<{ id: string }>(
      await request(h.server())
        .post('/api/v1/plans')
        .set(h.as(h.it1))
        .send({
          applicationId: await applicationOf(await h.plan('K2')),
          name: h.unique('Team'),
          provisioningType: 'K2',
          tier: 'Team',
          pricingModel: 'PER_SEAT',
          controlLevel: 'FULL',
        })
        .expect(201),
    ).id;
    const applicationId = await applicationOf(planId);
    const subscriptionId = await subscribe(planId, { endDate: '2025-12-31' });

    return { applicationId, planId, subscriptionId };
  };

  beforeAll(async () => {
    await h.start();
    designer = await h.jobTitle('Designer');
    // The grant reaches the retirement check only for the IT Admin in charge of the department of the person (QĐ-118d): it1 is.
    a1Employee = h.it1.employeeId;
    await h.department('P-DES', a1Employee);
    people = [];
    for (let index = 0; index < 6; index += 1) people.push(await h.member('P-DES', `E-R${index}`, designer));
  }, 300000);

  afterAll(async () => {
    await h.stop();
  });

  it('US-04-01 AC-9, QĐ-111g: nobody confirms, the IT Admin retires an application with nothing holding it, and the audit names them', async () => {
    const { applicationId } = await cleanApplication();
    const before = h.dataOf<{ retirement: Record<string, unknown> }>(
      await retirement(applicationId).expect(200),
    ).retirement;

    expect(before).toMatchObject({ status: 'APPROVED', canRetire: true });
    expect(before).not.toHaveProperty('confirmations');
    expect(before).not.toHaveProperty('confirmationTotal');
    expect(before).not.toHaveProperty('confirmed');
    expect(await statusOf(applicationId)).toBe('APPROVED');

    expect(h.dataOf<{ status: string }>(await retire(applicationId).expect(200)).status).toBe('RETIRED');

    expect(await statusOf(applicationId)).toBe('RETIRED');
    const row = (
      await h.ctx.sql.query<{ retired_by_app_user_id: string }>(
        `SELECT retired_by_app_user_id FROM applications WHERE id = $1`,
        [applicationId],
      )
    ).rows[0];
    expect(row).toEqual({ retired_by_app_user_id: h.it1.appUserId });
    const events = (await h.auditEvents('Application', applicationId)).filter((event) =>
      /RETIREMENT_CONFIRMED|RETIRED/.test(event.action),
    );
    expect(events.map((event) => event.action)).toEqual(['APPLICATION.RETIRED']);
    expect(events[0]).toMatchObject({ actor_app_user_id: h.it1.appUserId, after: { status: 'RETIRED' } });
  });

  it('QĐ-111g: the route that recorded the confirmation of a Business Owner is gone (404), and a retirement is still only when nothing holds it', async () => {
    const { applicationId, planId, subscriptionId } = await cleanApplication();
    const seat = await insertAssignment(people[1], planId, subscriptionId);

    await request(h.server())
      .post(`/api/v1/applications/${applicationId}/retirement-confirmations`)
      .set(h.as(h.it1))
      .send({ note: 'đồng ý' })
      .expect(404);
    expect(
      h.dataOf<{ retirement: { canRetire: boolean } }>(await retirement(applicationId).expect(200)).retirement,
    ).toMatchObject({ canRetire: false });
    expect(h.codeOf(await retire(applicationId).expect(409))).toBe('APPLICATION.RETIREMENT_BLOCKED');

    await h.ctx.sql.query(`UPDATE license_assignments SET valid_until = valid_from + 1 WHERE id = $1`, [seat]);
    expect(
      h.dataOf<{ retirement: { canRetire: boolean } }>(await retirement(applicationId).expect(200)).retirement
        .canRetire,
    ).toBe(true);
    expect(h.dataOf<{ status: string }>(await retire(applicationId).expect(200)).status).toBe('RETIRED');
  });

  it('DB-09: the last look at what holds the application is taken in the transaction that holds the locks', async () => {
    const { applicationId } = await cleanApplication();
    const holdings = jest.spyOn(h.ctx.app.get(AssignmentRepo, { strict: false }), 'holdingOfPlans');
    const plans = jest.spyOn(h.ctx.app.get(PlanRepo, { strict: false }), 'findOfApplication');
    try {
      await retire(applicationId).expect(200);

      // Every look at what holds the application is made under the locks and passes their transaction — the same one to
      // both readers (P28-06: `holdingOfPlans(planIds, day, take, tx)` takes it fourth; the third is the limit).
      expect(holdings.mock.calls.length).toBeGreaterThan(0);
      const transactions = holdings.mock.calls.map((call) => call[3]);
      expect(transactions.every((tx) => tx !== undefined)).toBe(true);
      expect(plans.mock.calls.at(-1)?.[1]).toBe(transactions.at(-1));
    } finally {
      holdings.mockRestore();
      plans.mockRestore();
    }
  });

  it('US-04-01 AC-9: is refused while assignments and a running subscription hold it, lists exactly them, and revokes nothing', async () => {
    const { applicationId } = await cleanApplication();
    const planId = await planIn(applicationId);
    const running = await subscribe(planId, { endDate: '2027-12-31' });
    const first = await insertAssignment(people[0], planId, running);
    const second = await insertAssignment(people[1], planId, running);
    const tasks = await taskCount();

    const refused = await retire(applicationId).expect(409);

    expect(h.codeOf(refused)).toBe('APPLICATION.RETIREMENT_BLOCKED');
    const details = h.detailsOf(refused) as unknown as Blockers;
    expect(details.assignments.map((item) => item.assignmentId).sort()).toEqual([first, second].sort());
    expect(details.assignments[0]).toMatchObject({ employeeCode: expect.stringMatching(/^E-R/) as string });
    expect(details.subscriptions.map((item) => item.subscriptionId)).toEqual([running]);
    expect(await statusOf(applicationId)).toBe('APPROVED');
    expect(await taskCount()).toBe(tasks);
    const open = await h.ctx.sql.query<{ n: string }>(
      `SELECT count(*) AS n FROM license_assignments WHERE plan_id = $1 AND valid_until IS NULL`,
      [planId],
    );
    expect(Number(open.rows[0].n)).toBe(2);
    expect(
      h.dataOf<{ retirement: { blockers: Blockers } }>(await retirement(applicationId).expect(200)).retirement.blockers,
    ).toMatchObject({
      subscriptions: [{ subscriptionId: running }],
    });
  });

  it('US-04-01 AC-9: an internal application with one assignment and no subscription is blocked by that assignment alone', async () => {
    const planId = await h.plan('K5');
    const applicationId = await applicationOf(planId);
    const assignmentId = await insertAssignment(people[2], planId, null);

    const refused = await retire(applicationId).expect(409);

    expect(h.codeOf(refused)).toBe('APPLICATION.RETIREMENT_BLOCKED');
    const details = h.detailsOf(refused) as unknown as Blockers;
    expect(details.assignments.map((item) => item.assignmentId)).toEqual([assignmentId]);
    expect(details.subscriptions).toEqual([]);
  });

  it('US-04-01 AC-14: a perpetual purchase never holds an application, and needs no liquidation first', async () => {
    const applicationId = h.dataOf<{ id: string }>(
      await request(h.server())
        .post('/api/v1/applications')
        .set(h.as(h.it1))
        .send(
          intakeBodyOf({
            name: h.unique('Office'),
            kind: 'LICENSED',
            vendorName: h.unique('Vendor'),
            dataSensitivity: 'LOW',
            communication: { personToPersonMessaging: false, callsOrMeetings: false, mailbox: false },
          }),
        )
        .expect(201),
    ).id;
    const planId = h.dataOf<{ id: string }>(
      await request(h.server())
        .post('/api/v1/plans')
        .set(h.as(h.it1))
        .send({
          applicationId,
          name: h.unique('Office 2021'),
          provisioningType: 'K4',
          keyBinding: 'ACCOUNT',
          controlLevel: 'FULL',
        })
        .expect(201),
    ).id;
    await request(h.server())
      .post('/api/v1/license-lots')
      .set(h.as(h.it1))
      .send({
        planId,
        licenseCount: 50,
        unitPrice: { amount: '500000', currency: 'VND' },
        purchasedOn: '2026-03-15',
        purpose: 'STOCK',
      })
      .expect(201);
    const assignmentId = await insertAssignment(people[3], planId, null, { from: '2026-04-01' });

    const refused = await retire(applicationId).expect(409);
    expect(h.codeOf(refused)).toBe('APPLICATION.RETIREMENT_BLOCKED');
    expect((h.detailsOf(refused) as unknown as Blockers).assignments.map((item) => item.assignmentId)).toEqual([
      assignmentId,
    ]);
    expect((h.detailsOf(refused) as unknown as Blockers).subscriptions).toEqual([]);

    await h.ctx.sql.query(`UPDATE license_assignments SET valid_until = $2 WHERE id = $1`, [assignmentId, h.today()]);
    await retire(applicationId).expect(200);
    expect(await statusOf(applicationId)).toBe('RETIRED');
  });

  it('does not hold an application with an assignment that failed or ended, or a term that ran out; it holds one that ends today or never', async () => {
    const { applicationId, planId, subscriptionId } = await cleanApplication();
    await insertAssignment(people[0], planId, subscriptionId, { failed: true });
    await insertAssignment(people[1], planId, subscriptionId, { from: '2025-02-01', until: '2025-03-01' });
    const view = h.dataOf<{ retirement: { blockers: Blockers; canRetire: boolean } }>(
      await retirement(applicationId).expect(200),
    );
    expect(view.retirement.blockers).toEqual({
      assignments: [],
      assignmentTotal: 0,
      assignmentsByPlan: [],
      subscriptions: [],
      subscriptionTotal: 0,
    });

    const today = await subscribe(await planIn(applicationId), { endDate: h.today() });
    const openEnded = await subscribe(await planIn(applicationId), {});

    const refused = await retire(applicationId).expect(409);

    expect(
      (h.detailsOf(refused) as unknown as Blockers).subscriptions.map((item) => item.subscriptionId).sort(),
    ).toEqual([today, openEnded].sort());
  });

  it('retires once and for good: a second retirement and a way back are both refused', async () => {
    const { applicationId } = await cleanApplication();
    await retire(applicationId).expect(200);

    expect(h.codeOf(await retire(applicationId).expect(409))).toBe('APPLICATION.ALREADY_RETIRED');
    await expect(
      h.ctx.sql.query(`UPDATE applications SET catalog_status = 'APPROVED', retired_at = NULL WHERE id = $1`, [
        applicationId,
      ]),
    ).rejects.toThrow(/never brought back/);
  });

  it('takes no seat under a retired application, from a request or from a baseline file', async () => {
    const planId = await h.plan('K5');
    const applicationId = await applicationOf(planId);
    await retire(applicationId).expect(200);

    const grant = await h.grant({ requestId: h.gate.grantable(people[4], planId) }).expect(409);
    const baseline = await h
      .upload({ planId }, h.file([{ employee_code: 'E-R5', account_identifier: 'e-r5@acme.vn' }]))
      .expect(409);

    expect(h.codeOf(grant)).toBe('SEAT_TARGET.APPLICATION_RETIRED');
    expect(h.codeOf(baseline)).toBe('SEAT_TARGET.APPLICATION_RETIRED');
  });

  it('a baseline file previewed before the retirement cannot be confirmed after it, and writes nothing', async () => {
    const planId = await h.plan('K5');
    const applicationId = await applicationOf(planId);
    const preview = h.dataOf<{ id: string; previewVersion: number }>(
      await h.upload({ planId }, h.file([{ employee_code: 'E-R4', account_identifier: 'e-r4@acme.vn' }])).expect(201),
    );
    await retire(applicationId).expect(200);

    const refused = await h.confirm(preview.id, preview.previewVersion).expect(409);

    expect(h.codeOf(refused)).toBe('SEAT_TARGET.APPLICATION_RETIRED');
    const held = await h.ctx.sql.query<{ n: string }>(
      `SELECT count(*) AS n FROM license_assignments WHERE plan_id = $1`,
      [planId],
    );
    expect(Number(held.rows[0].n)).toBe(0);
  });

  it('a retirement waits for a grant that is being made, and then finds the seat it holds', async () => {
    const planId = await h.plan('K5');
    const applicationId = await applicationOf(planId);
    const holder = new Client({ connectionString: h.ctx.database.url });
    await holder.connect();
    try {
      // The grant in flight: it holds the plan and has written its assignment, which is not committed yet.
      await holder.query('BEGIN');
      await holder.query('SELECT id FROM plans WHERE id = $1 FOR SHARE', [planId]);
      await insertAssignment(people[3], planId, null, { db: holder });

      const pending = retire(applicationId).then((response) => response);
      await waitForLockWaiters(h.ctx.sql, 1);
      await holder.query('COMMIT');
      const refused = await pending;

      expect(refused.status).toBe(409);
      expect(h.codeOf(refused)).toBe('APPLICATION.RETIREMENT_BLOCKED');
      expect(await statusOf(applicationId)).toBe('APPROVED');
    } finally {
      await holder.query('ROLLBACK').catch(() => undefined);
      await holder.end();
    }
  });

  it('shows an application that is retired as retired, with the day, and nothing left to decide', async () => {
    const { applicationId } = await cleanApplication();
    await retire(applicationId).expect(200);

    const { retirement: view } = h.dataOf<{
      retirement: { status: string; retiredAt: string | null; canRetire: boolean };
    }>(await retirement(applicationId).expect(200));

    expect(view.status).toBe('RETIRED');
    expect(view.retiredAt).not.toBeNull();
    expect(view.canRetire).toBe(false);
  });

  it('a grant and a retirement at the same moment never leave a retired application with a seat held under it', async () => {
    const planId = await h.plan('K5');
    const applicationId = await applicationOf(planId);

    const [granted, retired] = await Promise.all([
      h.grant({ requestId: h.gate.grantable(people[5], planId) }),
      retire(applicationId),
    ]);

    const held = await h.ctx.sql.query<{ n: string }>(
      `SELECT count(*) AS n FROM license_assignments WHERE plan_id = $1 AND failed_at IS NULL AND valid_until IS NULL`,
      [planId],
    );
    expect(Number(held.rows[0].n) > 0 && (await statusOf(applicationId)) === 'RETIRED').toBe(false);
    expect([granted.status, retired.status]).not.toEqual([201, 200]);
  });

  it('is for the IT Admin to retire; Finance only looks; an employee and the Super Admin do neither', async () => {
    const { applicationId } = await cleanApplication();
    const superAdmin = { ...h.it1, accessToken: h.admin };

    for (const account of [h.finance, h.employee, superAdmin]) {
      expect(h.codeOf(await retire(applicationId, account).expect(403))).toBe('AUTHORIZATION.FORBIDDEN');
    }
    await retirement(applicationId, h.finance).expect(200);
    await retirement(applicationId, h.employee).expect(403);
    expect(await statusOf(applicationId)).toBe('APPROVED');
    expect(h.codeOf(await retire(randomUUID()).expect(404))).toBe('APPLICATION.NOT_FOUND');
    expect(h.codeOf(await retirement(randomUUID()).expect(404))).toBe('APPLICATION.NOT_FOUND');
    expect(a1Employee).toBeDefined();
  });
});
