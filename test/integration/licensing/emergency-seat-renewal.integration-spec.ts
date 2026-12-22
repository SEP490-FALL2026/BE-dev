import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { SubscriptionPeriodApi } from '../../../src/modules/catalog/public/subscription-period.api';
import { EmergencySeatCarryRefusedError } from '../../../src/modules/catalog/public/subscription-period.errors';
import { principalOf } from '../../support/builders/account.builder';
import { emergencySeatFixture, insertEmergencySeat, JAN_15, JAN_20 } from '../../support/emergency-seat-db';
import { pretendBusinessToday } from '../../support/pretend-today';
import { SeatHarness } from '../../support/seat-baseline-harness';

const NEXT = '2028-01-01';

describe('emergency seats when recording the next period', () => {
  const h = new SeatHarness();
  beforeAll(async () => h.start(), 240_000);
  afterAll(async () => h.stop());

  async function prepare(until: string | null = null) {
    const fixture = await emergencySeatFixture(h.ctx.sql);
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
        carrySeats: Array.from({ length: 2 }, () => ({ planId: fixture.planId, from: nextFrom, untilExclusive: null })),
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
});
