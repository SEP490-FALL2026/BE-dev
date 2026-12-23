import request from 'supertest';
import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { AssignmentSeatOccupancy } from '../../../src/modules/licensing/assignment/occupancy/assignment-seat-occupancy.listener';
import { LicensingApi } from '../../../src/modules/licensing/public/licensing.api';
import { SharedPoolCapacityRepo } from '../../../src/modules/licensing/shared-pool/shared-pool-capacity.repo';
import { RenewalSeatsNeededService } from '../../../src/modules/licensing/subscription-renewal/seats-needed/renewal-seats-needed.service';
import {
  emergencySeatFixture,
  insertEmergencySeat,
  JAN_01,
  JAN_10,
  JAN_15,
  JAN_20,
} from '../../support/emergency-seat-db';
import { pretendBusinessToday } from '../../support/pretend-today';
import { SeatHarness } from '../../support/seat-baseline-harness';

describe('emergency seat occupancy (PostgreSQL)', () => {
  const h = new SeatHarness();

  beforeAll(async () => h.start(), 240_000);
  beforeEach(() => {
    pretendBusinessToday(h.ctx.app, JAN_10);
  });
  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => h.stop());

  it('VD-1(a) subtracts the emergency seat from the HTTP seat usage and the line view', async () => {
    const fixture = await emergencySeatFixture(h.ctx.sql);
    const { world, vendorId, subscriptionId, workspaceId, lineId } = fixture;
    const extraPlan = await world.plan(vendorId, 'Second plan');
    const extraLine = await world.line(subscriptionId, workspaceId, extraPlan, { ledgerOpenedOn: JAN_01 });
    await world.adjust(extraLine, JAN_01, 2);
    await h.ctx.sql.query('UPDATE subscriptions SET responsible_it_admin_employee_id = $2 WHERE id = $1', [
      subscriptionId,
      h.it1.employeeId,
    ]);
    await insertEmergencySeat(h.ctx.sql, fixture);

    expect(h.dataOf(await h.seatUsage(subscriptionId).expect(200))).toMatchObject({
      purchased: 5,
      occupied: 3,
      free: 2,
    });
    const view = await request(h.server()).get(`/api/v1/subscriptions/${subscriptionId}`).set(h.as(h.it1)).expect(200);
    const { lines } = h.dataOf<{ lines: { id: string; assignedToday: number; freeToday: number }[] }>(view);
    expect(lines.find((line) => line.id === lineId)).toMatchObject({ assignedToday: 3, freeToday: 0 });
  });

  it('VD-1(b,c) subtracts the emergency seat from the free pool and reports occupied seats', async () => {
    const fixture = await emergencySeatFixture(h.ctx.sql);
    await insertEmergencySeat(h.ctx.sql, fixture);
    const licensing = h.ctx.app.get(LicensingApi);
    const reader = h.ctx.app.get(AssignmentSeatOccupancy);
    expect((await licensing.freeSeatsOfPlans([fixture.planId], JAN_10)).get(fixture.planId)).toMatchObject({ free: 0 });
    expect((await reader.seatsOfSubscriptions([fixture.subscriptionId], JAN_10)).get(fixture.subscriptionId)).toEqual({
      occupied: 3,
      inRevocation: 0,
    });
  });

  it.each([
    ['a', JAN_10, 3],
    ['b', '2027-01-11', 2],
  ] as const)(
    'VD-19(%s) distinguishes a reservation today from one starting tomorrow',
    async (_part, from, expectedToday) => {
      const fixture = await emergencySeatFixture(h.ctx.sql);
      await insertEmergencySeat(h.ctx.sql, fixture, { from });
      const reader = h.ctx.app.get(AssignmentSeatOccupancy);
      expect(await reader.occupiedBySubscription(fixture.subscriptionId, JAN_10)).toBe(3);
      const byPlan = await reader.occupiedBySubscriptionPlans([fixture.subscriptionId], JAN_10);
      expect(byPlan.get(`${fixture.subscriptionId}:${fixture.planId}`)).toBe(expectedToday);
    },
  );

  it('VD-28(a) computes peak occupancy on the same day', async () => {
    const fixture = await emergencySeatFixture(h.ctx.sql);
    const { world, subscriptionId, planId } = fixture;
    await world.seat(subscriptionId, planId, await world.person('THIRD'), JAN_10, JAN_15);
    await insertEmergencySeat(h.ctx.sql, fixture, { from: JAN_15 });
    const repo = h.ctx.app.get(SharedPoolCapacityRepo);
    const peaks = await h.ctx.app.get(TransactionRunner).run((tx) => repo.occupancyOf(tx, [subscriptionId], JAN_10));
    expect(peaks.get(subscriptionId)).toEqual({ occupied: 3, inRevocation: 0 });
  });

  it.each([
    ['a', 2, null, 3],
    ['b', 2, JAN_20, 2],
    ['c', 0, null, 1],
  ] as const)(
    'VD-19b(%s) counts only open emergency intervals for the next period',
    async (_part, rights, until, total) => {
      const fixture = await emergencySeatFixture(h.ctx.sql, { rights });
      await insertEmergencySeat(h.ctx.sql, fixture, { until });
      const counts = await h.ctx.app.get(RenewalSeatsNeededService).countFor({
        subscriptionId: fixture.subscriptionId,
        planId: fixture.planId,
        vendorMinimumSeats: null,
        isPrimaryForPlan: false,
        renewalOn: '2027-12-31',
        today: JAN_10,
      });
      expect(counts).toMatchObject({ seatsNeeded: total, heldPastRenewal: total, target: total });
    },
  );

  it('VD-28(b) includes a line whose only occupancy is the emergency seat', async () => {
    const fixture = await emergencySeatFixture(h.ctx.sql, { rights: 0 });
    await insertEmergencySeat(h.ctx.sql, fixture);
    const repo = h.ctx.app.get(SharedPoolCapacityRepo);
    const { bySubscription, bySubscriptionPlan } = await repo.occupancyWithPlansOfMany(
      [fixture.subscriptionId],
      JAN_10,
    );
    expect(bySubscription.get(fixture.subscriptionId)).toEqual({ occupied: 1, inRevocation: 0 });
    expect(bySubscriptionPlan.get(`${fixture.subscriptionId}:${fixture.planId}`)).toBe(1);
  });

  it('VD-36d(f) counts a pending in-place switch and the emergency seat on the destination line', async () => {
    const fixture = await emergencySeatFixture(h.ctx.sql, { rights: 1 });
    const { world, subscriptionId, workspaceId, planId } = fixture;
    const {
      rows: [sourcePlan],
    } = await h.ctx.sql.query<{ id: string }>(
      `INSERT INTO plans (id, organization_id, application_id, name, normalized_name, provisioning_type,
                         pricing_model, control_level, tier)
       SELECT gen_random_uuid(), organization_id, application_id, 'Switch source', 'switch source', provisioning_type,
              pricing_model, control_level, tier FROM plans WHERE id = $1 RETURNING id`,
      [planId],
    );
    const sourceLine = await world.line(subscriptionId, workspaceId, sourcePlan.id, { ledgerOpenedOn: JAN_01 });
    await world.adjust(sourceLine, JAN_01, 1);
    const employeeId = await world.person('SWITCH');
    await world.seat(subscriptionId, sourcePlan.id, employeeId, JAN_01);
    await h.ctx.sql.query(
      `WITH pending AS (
         INSERT INTO license_assignments (id, organization_id, kind, source, plan_id, subscription_id, employee_id,
              account_identifier, normalized_account_identifier, valid_from, valid_from_basis,
              switch_source_assignment_id, created_by_app_user_id)
         SELECT gen_random_uuid(), organization_id, 'PERSONAL', 'REQUEST', $1, subscription_id, employee_id,
              'switch@acme.vn', 'switch@acme.vn', $2, 'ACTUAL', id, $3
           FROM license_assignments WHERE subscription_id = $4 AND plan_id = $5 AND employee_id = $6
         RETURNING id, organization_id
       ) INSERT INTO provisioning_tasks (id, organization_id, assignment_id, kind, channel, status, request_id,
                                         max_attempts, created_by_app_user_id)
         SELECT gen_random_uuid(), organization_id, id, 'GRANT', 'MANUAL', 'QUEUED', gen_random_uuid(), 4, $3
         FROM pending`,
      [planId, JAN_10, h.it1.appUserId, subscriptionId, sourcePlan.id, employeeId],
    );
    await insertEmergencySeat(h.ctx.sql, fixture);

    const occupancy = await h.ctx.app
      .get(AssignmentSeatOccupancy)
      .occupiedBySubscriptionPlans([subscriptionId], JAN_10);
    expect(occupancy.get(`${subscriptionId}:${planId}`)).toBe(3);
    await expect(world.seat(subscriptionId, planId, await world.person('EXTRA'), JAN_10)).rejects.toMatchObject({
      code: '23514',
      constraint: 'license_assignments_seat_capacity',
    });
  });
});
