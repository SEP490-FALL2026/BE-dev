import request from 'supertest';
import { TransactionRunner, type DbTx } from '../../../src/infrastructure/database/transaction-runner';
import { SubscriptionPeriodApi } from '../../../src/modules/catalog/public/subscription-period.api';
import { EmergencySeatCarryRefusedError } from '../../../src/modules/catalog/public/subscription-period.errors';
import { EmergencySeatRepo } from '../../../src/modules/catalog/workspace/emergency-seat/emergency-seat.repo';
import { AssignmentService } from '../../../src/modules/licensing/assignment/assignment.service';
import { principalOf } from '../../support/builders/account.builder';
import { emergencySeatFixture, insertEmergencySeat, JAN_15, JAN_20 } from '../../support/emergency-seat-db';
import { waitForLockShape } from '../../support/lock-wait';
import { pretendBusinessToday } from '../../support/pretend-today';
import { SeatHarness } from '../../support/seat-baseline-harness';

const NEXT = '2028-01-01';

describe('emergency seats when recording the next period', () => {
  const h = new SeatHarness();
  beforeAll(async () => h.start(), 240_000);
  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => h.stop());

  async function prepare(until: string | null = null, rights = 2) {
    const fixture = await emergencySeatFixture(h.ctx.sql, { rights });
    await h.ctx.sql.query('UPDATE workspaces SET responsible_it_admin_employee_id = $2 WHERE id = $1', [
      fixture.workspaceId,
      h.it1.employeeId,
    ]);
    await insertEmergencySeat(h.ctx.sql, fixture, { until, reason: 'TURNED_OFF' });
    return fixture;
  }

  async function renew(
    fixture: Awaited<ReturnType<typeof prepare>>,
    quantity: number,
    nextFrom = NEXT,
    noLines = false,
    rights = 2,
  ) {
    const actor = await principalOf(h.ctx, h.it1.accessToken);
    const catalog = h.ctx.app.get(SubscriptionPeriodApi);
    return h.ctx.app.get(TransactionRunner).run((tx) =>
      catalog.recordNextPeriod(tx, actor, {
        previousSubscriptionId: fixture.subscriptionId,
        billingCycle: 'MONTHLY',
        startDate: nextFrom,
        endDate: '2028-12-31',
        autoRenew: true,
        allowsMidTermReduction: false,
        ...(noLines
          ? { purchasedQuantity: quantity, unitPrice: { amount: '310000', currency: 'VND' } }
          : {
              lines: [
                { previousLineId: fixture.lineId, quantity, monthlyUnitPrice: { amount: '310000', currency: 'VND' } },
              ],
            }),
        carrySeats: Array.from({ length: rights }, () => ({
          planId: fixture.planId,
          from: nextFrom,
          untilExclusive: null,
        })),
      }),
    );
  }

  async function reserved(workspaceId: string) {
    const { rows } = await h.ctx.sql.query<{
      subscription_id: string;
      from: string;
      until: string | null;
      end_reason: string | null;
    }>(
      `SELECT subscription_id, valid_from::text AS "from", valid_until::text AS "until", end_reason
         FROM workspace_emergency_seats WHERE workspace_id = $1 ORDER BY valid_from`,
      [workspaceId],
    );
    return rows;
  }

  async function switchOff(workspaceId: string) {
    const { updatedAt } = h.dataOf<{ updatedAt: string }>(
      await request(h.server()).get(`/api/v1/workspaces/${workspaceId}`).set(h.as(h.it1)).expect(200),
    );
    return request(h.server())
      .patch(`/api/v1/workspaces/${workspaceId}`)
      .set(h.as(h.it1))
      .send({
        expectedUpdatedAt: updatedAt,
        emergencyAccount: {
          identity: 'breakglass@co',
          occupiesSeat: false,
          holderEmployeeId: h.it1.employeeId,
          lastReviewedOn: '2027-01-10',
        },
      });
  }

  async function renewWithPeople(fixture: Awaited<ReturnType<typeof prepare>>, locked?: (tx: DbTx) => Promise<void>) {
    const actor = await principalOf(h.ctx, h.it1.accessToken);
    const catalog = h.ctx.app.get(SubscriptionPeriodApi);
    const rights = await h.ctx.sql.query<{ id: string }>(
      'SELECT id FROM license_assignments WHERE subscription_id = $1',
      [fixture.subscriptionId],
    );
    return h.ctx.app.get(TransactionRunner).run(async (tx) => {
      await catalog.lockPeriod(tx, fixture.subscriptionId);
      if (locked) await locked(tx);
      const next = await catalog.recordNextPeriod(tx, actor, {
        previousSubscriptionId: fixture.subscriptionId,
        billingCycle: 'MONTHLY',
        startDate: NEXT,
        endDate: '2028-12-31',
        autoRenew: true,
        allowsMidTermReduction: false,
        lines: [{ previousLineId: fixture.lineId, quantity: 3 }],
        carrySeats: rights.rows.map(() => ({ planId: fixture.planId, from: NEXT, untilExclusive: null })),
      });
      await h.ctx.app.get(AssignmentService).carry(tx, {
        assignmentIds: rights.rows.map((row) => row.id),
        nextSubscriptionId: next.subscriptionId,
        startDate: NEXT,
        actorAppUserId: h.it1.appUserId,
      });
      return next;
    });
  }

  it.each(['renewal', 'patch'] as const)(
    'VD-27 switches off while recording the next period, with %s first',
    async (first) => {
      const fixture = await prepare();
      pretendBusinessToday(h.ctx.app, '2027-12-05');
      let entered!: (pid: number) => void;
      let release!: () => void;
      const holding = new Promise<number>((resolve) => {
        entered = resolve;
      });
      const proceed = new Promise<void>((resolve) => {
        release = resolve;
      });
      const pause = async (tx: DbTx) => {
        const [session] = await tx.$queryRaw<{ pid: number }[]>`SELECT pg_backend_pid() AS pid`;
        entered(session.pid);
        await proceed;
      };
      if (first === 'patch') {
        const repo = h.ctx.app.get(EmergencySeatRepo);
        const lockChain = repo.lockChain.bind(repo);
        jest.spyOn(repo, 'lockChain').mockImplementationOnce(async (tx, periods, lines) => {
          await lockChain(tx, periods, lines);
          await pause(tx);
        });
      }

      const patch = () => switchOff(fixture.workspaceId);
      const renew = () => renewWithPeople(fixture, first === 'renewal' ? pause : undefined);
      const firstJob = first === 'renewal' ? renew() : patch();
      try {
        const pid = await Promise.race([
          holding,
          firstJob.then(() => {
            throw new Error('First operation did not stop at the period lock');
          }),
        ]);
        const secondJob = first === 'renewal' ? patch() : renew();
        try {
          await waitForLockShape(h.ctx.sql, [], null, (wait) => wait.blockedBy.includes(pid), Date.now() + 4000, first);
        } finally {
          release();
          await secondJob;
        }
        const response = first === 'renewal' ? await secondJob : await firstJob;
        expect(response).toMatchObject({ status: 200 });
        expect((await reserved(fixture.workspaceId)).every((seat) => seat.until !== null)).toBe(true);
        expect(
          (
            await h.ctx.sql.query(
              'SELECT a.id FROM license_assignments a JOIN subscriptions s ON s.id = a.subscription_id WHERE s.renewed_from_id = $1',
              [fixture.subscriptionId],
            )
          ).rows,
        ).toHaveLength(2);
      } finally {
        release();
        await firstJob;
      }
    },
  );

  it('VD-13 carries the seat within the same transaction', async () => {
    const fixture = await prepare();
    const next = await renew(fixture, 3);
    expect(await reserved(fixture.workspaceId)).toEqual([
      { subscription_id: fixture.subscriptionId, from: '2027-01-10', until: NEXT, end_reason: 'MOVED_TO_NEXT_PERIOD' },
      { subscription_id: next.subscriptionId, from: NEXT, until: null, end_reason: null },
    ]);
  });

  it('VD-13b preserves the end of a finite interval when recording a retroactive renewal', async () => {
    const fixture = await prepare(JAN_20);
    pretendBusinessToday(h.ctx.app, '2027-01-25');
    const ended = () =>
      h.ctx.sql.query<{ ended_at: string }>(
        'SELECT ended_at::text FROM workspace_emergency_seats WHERE workspace_id = $1 ORDER BY valid_from',
        [fixture.workspaceId],
      );
    const original = (await ended()).rows[0];
    const next = await renew(fixture, 3, JAN_15);
    expect(await reserved(fixture.workspaceId)).toEqual([
      { subscription_id: fixture.subscriptionId, from: '2027-01-10', until: JAN_15, end_reason: 'TURNED_OFF' },
      { subscription_id: next.subscriptionId, from: JAN_15, until: JAN_20, end_reason: 'TURNED_OFF' },
    ]);
    expect((await ended()).rows).toEqual([original, original]);
  });

  it('VD-14 rejects insufficient capacity and rolls back every next-period row', async () => {
    const fixture = await prepare();
    await expect(renew(fixture, 2, NEXT, true)).rejects.toMatchObject({
      constructor: EmergencySeatCarryRefusedError,
      planId: fixture.planId,
      seatsInUse: 3,
      quantity: 2,
      emergencySeats: 1,
    });
    expect(await reserved(fixture.workspaceId)).toEqual([
      { subscription_id: fixture.subscriptionId, from: '2027-01-10', until: null, end_reason: null },
    ]);
    expect(
      (await h.ctx.sql.query('SELECT id FROM subscriptions WHERE renewed_from_id = $1', [fixture.subscriptionId]))
        .rowCount,
    ).toBe(0);
  });

  it('VD-15c carries an emergency seat onto the implicitly created destination line', async () => {
    const fixture = await prepare(null, 1);
    const next = await renew(fixture, 2, NEXT, true, 1);

    expect(await reserved(fixture.workspaceId)).toEqual([
      { subscription_id: fixture.subscriptionId, from: '2027-01-10', until: NEXT, end_reason: 'MOVED_TO_NEXT_PERIOD' },
      { subscription_id: next.subscriptionId, from: NEXT, until: null, end_reason: null },
    ]);
    expect(await h.ctx.app.get(SubscriptionPeriodApi).linesOfSubscription(next.subscriptionId)).toEqual([
      expect.objectContaining({ planId: fixture.planId, renewedFromLineId: fixture.lineId }),
    ]);
  });

  it.each([
    ['a', JAN_20, true],
    ['b', '2027-01-17', false],
  ] as const)(
    'VD-35(%s) checks the combined peak of rights and emergency seats on the same day',
    async (_part, from, fits) => {
      const fixture = await emergencySeatFixture(h.ctx.sql, { rights: 0 });
      const { subscriptionId, world, planId, lineId } = fixture;
      await world.seat(subscriptionId, planId, await world.person('ENDS'), '2027-01-01', '2027-01-18');
      await world.seat(subscriptionId, planId, await world.person('STAYS'), '2027-01-01');
      await insertEmergencySeat(h.ctx.sql, fixture, { from });
      const actor = await principalOf(h.ctx, h.it1.accessToken);
      const catalog = h.ctx.app.get(SubscriptionPeriodApi);
      const record = h.ctx.app.get(TransactionRunner).run((tx) =>
        catalog.recordNextPeriod(tx, actor, {
          previousSubscriptionId: subscriptionId,
          billingCycle: 'MONTHLY',
          startDate: JAN_15,
          endDate: '2027-12-31',
          autoRenew: true,
          allowsMidTermReduction: false,
          lines: [{ previousLineId: lineId, quantity: 2 }],
          carrySeats: [
            { planId, from: JAN_15, untilExclusive: '2027-01-18' },
            { planId, from: JAN_15, untilExclusive: null },
          ],
        }),
      );

      if (fits) {
        const next = await record;
        expect(await reserved(fixture.workspaceId)).toEqual(
          expect.arrayContaining([{ subscription_id: next.subscriptionId, from, until: null, end_reason: null }]),
        );
      } else {
        await expect(record).rejects.toMatchObject({
          constructor: EmergencySeatCarryRefusedError,
          seatsInUse: 3,
          quantity: 2,
          emergencySeats: 1,
        });
      }
    },
  );

  it.each([
    ['15', false],
    ['15d', true],
  ] as const)('VD-%s ends the reservation if no matching line is created', async (_example, zero) => {
    const fixture = await prepare(null, 0);
    const otherPlan = await fixture.world.plan(fixture.vendorId, 'Next plan');
    const otherLine = await fixture.world.line(fixture.subscriptionId, fixture.workspaceId, otherPlan, {
      ledgerOpenedOn: '2027-01-01',
    });
    await fixture.world.adjust(otherLine, '2027-01-01', 2);
    const actor = await principalOf(h.ctx, h.it1.accessToken);
    const catalog = h.ctx.app.get(SubscriptionPeriodApi);
    await h.ctx.app.get(TransactionRunner).run((tx) =>
      catalog.recordNextPeriod(tx, actor, {
        previousSubscriptionId: fixture.subscriptionId,
        billingCycle: 'MONTHLY',
        startDate: NEXT,
        endDate: '2028-12-31',
        autoRenew: true,
        allowsMidTermReduction: false,
        lines: [
          { previousLineId: otherLine, quantity: 2 },
          ...(zero ? [{ previousLineId: fixture.lineId, quantity: 0 }] : []),
        ],
        carrySeats: [],
      }),
    );

    expect(await reserved(fixture.workspaceId)).toEqual([
      { subscription_id: fixture.subscriptionId, from: '2027-01-10', until: NEXT, end_reason: 'NO_NEXT_LINE' },
    ]);
    expect(
      (
        await h.ctx.sql.query(
          `SELECT code FROM in_app_notifications WHERE recipient_employee_id = $1 AND code = 'WORKSPACE_EMERGENCY_SEAT_ENDED'
         AND params->>'workspaceId' = $2`,
          [h.it1.employeeId, fixture.workspaceId],
        )
      ).rows,
    ).toEqual([{ code: 'WORKSPACE_EMERGENCY_SEAT_ENDED' }]);
  });
});
