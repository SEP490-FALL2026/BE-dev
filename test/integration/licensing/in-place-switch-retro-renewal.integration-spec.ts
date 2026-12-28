import { randomUUID } from 'node:crypto';
import { LicensingSeatMonthApi } from '../../../src/modules/licensing/public/licensing-seat-month.api';
import { emergencySeatFixture, insertEmergencySeat, JAN_01, JAN_10 } from '../../support/emergency-seat-db';
import { pretendBusinessToday } from '../../support/pretend-today';
import { RenewalHarness } from '../../support/renewal-harness';

const h = new RenewalHarness();
const GRANTED = '2027-01-08';
const RETRO = '2027-01-06';

describe('a completed in-place switch across a retroactive renewal', () => {
  beforeAll(async () => {
    await h.start();
    await h.withApprover();
  }, 240_000);
  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => h.stop());

  const prepare = async (pendingFrom?: string) => {
    pretendBusinessToday(h.ctx.app, JAN_10);
    const fixture = await emergencySeatFixture(h.ctx.sql, { rights: 0 });
    const { subscriptionId, workspaceId, planId, world } = fixture;
    await h.ctx.sql.query('UPDATE subscriptions SET responsible_it_admin_employee_id = $2 WHERE id = $1', [
      subscriptionId,
      h.it1.employeeId,
    ]);
    const {
      rows: [target],
    } = await h.ctx.sql.query<{ id: string }>(
      `INSERT INTO plans (id, organization_id, application_id, name, normalized_name, provisioning_type,
                          pricing_model, control_level, key_binding, tier)
       SELECT gen_random_uuid(), organization_id, application_id, 'Switch target', 'switch target', provisioning_type,
              pricing_model, control_level, key_binding, tier FROM plans WHERE id = $1 RETURNING id`,
      [planId],
    );
    const targetLine = await world.line(subscriptionId, workspaceId, target.id, { ledgerOpenedOn: '2026-12-31' });
    await world.adjust(targetLine, JAN_01, 3);
    const employeeId = await world.person('SWITCH');
    await world.seat(subscriptionId, planId, employeeId, JAN_01, pendingFrom ? null : GRANTED);
    const {
      rows: [source],
    } = await h.ctx.sql.query<{ id: string }>(
      'SELECT id FROM license_assignments WHERE subscription_id = $1 AND employee_id = $2',
      [subscriptionId, employeeId],
    );
    const nextSeat = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO license_assignments (id, organization_id, kind, source, plan_id, subscription_id, employee_id,
           account_identifier, normalized_account_identifier, valid_from, valid_from_basis, expected_end_date,
           granted_on, switch_source_assignment_id, created_by_app_user_id)
       VALUES ($1, $2, 'PERSONAL', 'REQUEST', $3, $4, $5, 'switched@acme.vn', 'switched@acme.vn', $6,
               'ACTUAL', NULL, $7, $8, $9)`,
      [
        nextSeat,
        world.organizationId,
        target.id,
        subscriptionId,
        employeeId,
        pendingFrom ?? '2027-01-05',
        pendingFrom ? null : GRANTED,
        source.id,
        h.it1.appUserId,
      ],
    );
    if (pendingFrom) {
      await h.ctx.sql.query(
        `INSERT INTO provisioning_tasks (id, organization_id, assignment_id, kind, channel, status, request_id,
                                         max_attempts, created_by_app_user_id)
         VALUES (gen_random_uuid(), $1, $2, 'GRANT', 'MANUAL', 'QUEUED', gen_random_uuid(), 4, $3)`,
        [world.organizationId, nextSeat, h.it1.appUserId],
      );
    }
    return { ...fixture, previousSeat: source.id, nextSeat, targetLine, targetPlan: target.id };
  };

  const renew = async (fixture: Awaited<ReturnType<typeof prepare>>, date: string, quantity: number) => {
    // The seats were acquired in January, after this vendor's deadline for renewal.
    await h.ctx.sql.query(
      `UPDATE subscriptions SET billing_cycle = 'ANNUAL', commitment_term_months = 12,
                                renewal_date = $2::date, notice_deadline = '2026-12-31' WHERE id = $1`,
      [fixture.subscriptionId, date],
    );
    const lines = [
      { subscriptionLineId: fixture.lineId, quantity: 3 },
      { subscriptionLineId: fixture.targetLine, quantity },
    ];
    return h.propose({
      subscriptionId: fixture.subscriptionId,
      lines,
      outcome: 'AS_DECIDED',
      evidenceDocumentIds: [await h.renewalEvidence()],
      nextPeriod: {
        billingCycle: 'ANNUAL',
        startDate: date,
        endDate: '2027-12-31',
        noticeDeadline: '2027-12-01',
        autoRenew: true,
        allowsMidTermReduction: false,
        lines: lines.map((line) => ({ ...line, monthlyUnitPrice: { amount: '310000', currency: 'VND' } })),
      },
    });
  };

  const datesOf = async (source: string) =>
    (
      await h.ctx.sql.query<{ from: string; until: string | null }>(
        `SELECT valid_from::text AS "from", valid_until::text AS "until"
       FROM license_assignments WHERE id = $1 OR predecessor_id = $1 ORDER BY predecessor_id NULLS FIRST`,
        [source],
      )
    ).rows;

  it('VD-36 splits the two rights on the period start and the actual switch date', async () => {
    const fixture = await prepare();
    const response = await renew(fixture, RETRO, 2);
    expect(response.status === 201 ? 201 : h.codeOf(response)).toBe(201);
    expect(await datesOf(fixture.previousSeat)).toEqual([
      { from: JAN_01, until: RETRO },
      { from: RETRO, until: GRANTED },
    ]);
    expect(await datesOf(fixture.nextSeat)).toEqual([
      { from: '2027-01-05', until: GRANTED },
      { from: GRANTED, until: null },
    ]);
  });

  it.each([
    ['a', '2027-01-07', 201],
    ['b', null, 409],
  ] as const)('VD-36b(%s) compares peak occupancy on the destination line', async (_part, until, status) => {
    const fixture = await prepare();
    await fixture.world.seat(
      fixture.subscriptionId,
      fixture.targetPlan,
      await fixture.world.person('OTHER'),
      JAN_01,
      until,
    );
    const result = await renew(fixture, RETRO, 1);
    expect({ status: result.status, error: result.status === status ? undefined : h.codeOf(result) }).toEqual({
      status,
      error: undefined,
    });
    if (status === 409) {
      expect(h.codeOf(result)).toBe('SUBSCRIPTION_RENEWAL.EXCESS_NOT_REVOKED');
      expect(h.detailsOf(result)).toMatchObject({ seatsInUse: 2, quantity: 1 });
    } else {
      expect(await datesOf(fixture.nextSeat)).toHaveLength(2);
    }
  });

  it('VD-36e keeps the two seat days from the actual grant to the next period', async () => {
    const fixture = await prepare();
    const response = await renew(fixture, JAN_10, 2);
    expect(response.status === 201 ? 201 : h.codeOf(response)).toBe(201);
    const { renewal } = h.dataOf<{ renewal: { outcomeDetail: { nextSubscriptionId: string } } }>(response);
    expect(await datesOf(fixture.nextSeat)).toEqual([
      { from: '2027-01-05', until: JAN_10 },
      { from: JAN_10, until: null },
    ]);
    const api = h.ctx.app.get(LicensingSeatMonthApi);
    expect(await api.getSeatsOfMonth(JAN_01, undefined, fixture.subscriptionId)).toContainEqual(
      expect.objectContaining({ assignmentId: fixture.nextSeat, heldFrom: GRANTED, heldUntil: JAN_10 }),
    );
    expect(await api.getSeatsOfMonth(JAN_01, undefined, renewal.outcomeDetail.nextSubscriptionId)).toContainEqual(
      expect.objectContaining({ planId: fixture.targetPlan, heldFrom: JAN_10, heldUntil: null }),
    );
  });

  it.each([
    ['c', '2027-01-05', 1, false, 'EXCESS_NOT_REVOKED'],
    ['d', '2027-01-05', 2, false, 'SEATS_HAVE_OPEN_TASKS'],
    ['e', RETRO, 1, false, 'EXCESS_NOT_REVOKED'],
    ['e2', RETRO, 2, false, 'SEATS_HAVE_OPEN_TASKS'],
    ['f', '2027-01-05', 2, true, 'SEATS_HAVE_OPEN_TASKS'],
  ] as const)(
    'VD-36d(%s) handles an in-place change that is still waiting for grant',
    async (_part, queuedOn, quantity, emergency, code) => {
      const fixture = await prepare(queuedOn);
      const activeHolder = await fixture.world.person('ACTIVE');
      await fixture.world.seat(fixture.subscriptionId, fixture.targetPlan, activeHolder, JAN_01);
      if (emergency) {
        await insertEmergencySeat(
          h.ctx.sql,
          { ...fixture, lineId: fixture.targetLine, planId: fixture.targetPlan },
          { from: JAN_01 },
        );
      }

      const response = await renew(fixture, RETRO, quantity);

      expect({ status: response.status, error: response.status === 409 ? undefined : h.codeOf(response) }).toEqual({
        status: 409,
        error: undefined,
      });
      expect(h.codeOf(response)).toBe(`SUBSCRIPTION_RENEWAL.${code}`);
      expect(await datesOf(fixture.nextSeat)).toEqual([{ from: queuedOn, until: null }]);
    },
  );
});
