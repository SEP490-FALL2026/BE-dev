import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { AuditApi } from '../../../src/modules/audit/public/audit.api';
import { SharedPoolLineFactsService } from '../../../src/modules/budgets/shared-pool-line/shared-pool-line-facts.service';
import { NotificationsApi } from '../../../src/modules/notifications/public/notifications.api';
import { emergencySeatFixture, insertEmergencySeat } from '../../support/emergency-seat-db';
import { pretendBusinessToday } from '../../support/pretend-today';
import { RenewalHarness, type RenewalUnit } from '../../support/renewal-harness';

describe('recording a renewal with an emergency seat over HTTP', () => {
  const h = new RenewalHarness();
  let decider: RenewalUnit['head'];

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
    decider = (await h.unit(0)).head;
  }, 300_000);

  afterAll(async () => h.stop());
  afterEach(() => jest.restoreAllMocks());

  async function moveBeforeLateRenewal(fixture: Awaited<ReturnType<typeof emergencySeatFixture>>) {
    const { subscriptionId, vendorId, world } = fixture;
    const destination = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO workspaces (id, organization_id, vendor_id, name, normalized_name, responsible_it_admin_employee_id, updated_at)
       VALUES ($1, $2, $3, 'Destination', 'destination', $4, now())`,
      [destination, world.organizationId, vendorId, h.it1.employeeId],
    );
    await h.ctx.sql.query(
      `UPDATE subscriptions SET responsible_it_admin_employee_id = $2, billing_cycle = 'ANNUAL',
                                commitment_term_months = 12, renewal_date = '2027-12-31', notice_deadline = '2027-12-24'
        WHERE id = $1`,
      [subscriptionId, h.it1.employeeId],
    );
    await insertEmergencySeat(h.ctx.sql, fixture);
    pretendBusinessToday(h.ctx.app, '2028-01-02');
    await request(h.server())
      .patch(`/api/v1/subscriptions/${subscriptionId}`)
      .set(h.as(h.it1))
      .send({ expectedUpdatedAt: await h.subscriptionVersionOf(subscriptionId), workspaceId: destination })
      .expect(200);

    pretendBusinessToday(h.ctx.app, '2028-01-03');
    return destination;
  }

  it.each([
    ['one-step', 3],
    ['one-step', 2],
    ['legacy outcome', 3],
    ['legacy outcome', 2],
  ] as const)(
    'VD-42 records a late renewal after a workspace move through %s with %i seats',
    async (route, quantity) => {
      const fixture = await emergencySeatFixture(h.ctx.sql);
      const { subscriptionId } = fixture;
      await h.ctx.sql.query('UPDATE license_assignments SET granted_on = valid_from WHERE subscription_id = $1', [
        subscriptionId,
      ]);
      const destination = await moveBeforeLateRenewal(fixture);
      const body = {
        outcome: quantity === 3 ? 'AS_DECIDED' : 'DIFFERENT',
        evidenceDocumentIds: [await h.renewalEvidence()],
        nextPeriod: {
          billingCycle: 'ANNUAL',
          purchasedQuantity: quantity,
          unitPrice: { amount: '1000000', currency: 'VND' },
          autoRenew: true,
          allowsMidTermReduction: false,
          startDate: '2028-01-01',
          endDate: '2028-12-31',
          noticeDeadline: '2028-12-01',
        },
      };
      if (route === 'one-step') {
        await h.propose({ ...body, subscriptionId, choice: 'RENEW', proposedQuantity: 3 }).expect(201);
      } else {
        const id = await h.legacyDecidedRenewal(subscriptionId, {
          choice: 'RENEW',
          quantity: 3,
          decidedBy: decider,
        });
        await h.outcome(id, body).expect(200);
      }
      const { rows } = await h.ctx.sql.query(
        `SELECT subscription_id, valid_from::text, valid_until::text, end_reason
       FROM workspace_emergency_seats WHERE workspace_id = $1 OR workspace_id = $2`,
        [fixture.workspaceId, destination],
      );
      expect(rows).toEqual([
        {
          subscription_id: subscriptionId,
          valid_from: '2027-01-10',
          valid_until: '2028-01-01',
          end_reason: 'WORKSPACE_CHANGED',
        },
      ]);
      if (quantity === 3) {
        const {
          rows: [line],
        } = await h.ctx.sql.query<{ subscription_id: string; monthly: string }>(
          `SELECT l.subscription_id, l.monthly_unit_price_minor::text AS monthly
           FROM subscription_lines l JOIN subscriptions s ON s.id = l.subscription_id WHERE s.renewed_from_id = $1`,
          [subscriptionId],
        );
        const [cost] = await h.ctx.app
          .get(SharedPoolLineFactsService)
          .reviewLinesOfMonth('2028-01-01', line.subscription_id);
        expect(cost.emergencySeatMinor).toBe(0n);
        expect((cost.idleCostMinor ?? 0n) + (cost.emergencySeatMinor ?? 0n)).toBe(BigInt(line.monthly));
      }
    },
  );

  it('VD-42(c) trims the old workspace interval silently when the legacy renewal drops its line', async () => {
    const fixture = await emergencySeatFixture(h.ctx.sql, { rights: 0 });
    const { world, vendorId, workspaceId, subscriptionId, lineId } = fixture;
    const otherPlan = await world.plan(vendorId, 'Retained plan');
    const otherLine = await world.line(subscriptionId, workspaceId, otherPlan, { ledgerOpenedOn: '2027-01-01' });
    await world.adjust(otherLine, '2027-01-01', 2);
    await moveBeforeLateRenewal(fixture);
    const id = await h.legacyDecidedRenewal(subscriptionId, { choice: 'REDUCE', quantity: 2, decidedBy: decider });
    const notify = jest.spyOn(h.ctx.app.get(NotificationsApi), 'notifyInApp');
    const audit = jest.spyOn(h.ctx.app.get(AuditApi), 'record');

    await h
      .outcome(id, {
        outcome: 'AS_DECIDED',
        nextPeriod: {
          billingCycle: 'ANNUAL',
          startDate: '2028-01-01',
          endDate: '2028-12-31',
          noticeDeadline: '2028-12-01',
          autoRenew: true,
          allowsMidTermReduction: false,
          lines: [
            { subscriptionLineId: lineId, quantity: 0 },
            { subscriptionLineId: otherLine, quantity: 2, monthlyUnitPrice: { amount: '310000', currency: 'VND' } },
          ],
        },
      })
      .expect(200);

    expect(notify.mock.calls.map(([, event]) => event.code)).not.toContain('WORKSPACE_EMERGENCY_SEAT_ENDED');
    expect(audit.mock.calls.map(([, event]) => event.after?.endReason)).not.toContain('NO_NEXT_LINE');
    const { rows } = await h.ctx.sql.query(
      `SELECT subscription_line_id, valid_until::text, end_reason FROM workspace_emergency_seats
       WHERE workspace_id = $1`,
      [workspaceId],
    );
    expect(rows).toEqual([
      { subscription_line_id: lineId, valid_until: '2028-01-01', end_reason: 'WORKSPACE_CHANGED' },
    ]);
  });

  it.each([
    ['VD-15e', true, true],
    ['VD-16(b)', false, true],
    ['VD-16(b) without a responsible IT Admin', false, false],
  ] as const)(
    '%s runs the actual renewal expiry job and updates the reservation',
    async (_case, autoRenew, recipient) => {
      const fixture = await emergencySeatFixture(h.ctx.sql);
      const { subscriptionId, workspaceId } = fixture;
      await h.ctx.sql.query(
        `UPDATE subscriptions SET responsible_it_admin_employee_id = $2, auto_renew = $3, billing_cycle = 'ANNUAL',
          commitment_term_months = 12, renewal_date = '2028-01-01', notice_deadline = '2027-12-24' WHERE id = $1`,
        [subscriptionId, h.it1.employeeId, autoRenew],
      );
      await h.ctx.sql.query('UPDATE workspaces SET responsible_it_admin_employee_id = $2 WHERE id = $1', [
        workspaceId,
        recipient ? h.it1.employeeId : null,
      ]);
      const {
        rows: [seat],
      } = await insertEmergencySeat(h.ctx.sql, fixture);
      pretendBusinessToday(h.ctx.app, '2028-01-02');
      expect(await h.sweepOn('2028-01-02')).toMatchObject({ failed: 0 });
      const reservations = await h.ctx.sql.query(
        `SELECT subscription_id, valid_from::text, valid_until::text, end_reason FROM workspace_emergency_seats
       WHERE workspace_id = $1 ORDER BY valid_from`,
        [workspaceId],
      );
      expect(reservations.rows).toEqual(
        autoRenew
          ? [
              {
                subscription_id: subscriptionId,
                valid_from: '2027-01-10',
                valid_until: '2028-01-01',
                end_reason: 'MOVED_TO_NEXT_PERIOD',
              },
              {
                subscription_id: expect.any(String) as string,
                valid_from: '2028-01-01',
                valid_until: null,
                end_reason: null,
              },
            ]
          : [
              {
                subscription_id: subscriptionId,
                valid_from: '2027-01-10',
                valid_until: '2028-01-01',
                end_reason: 'LINE_CLOSED',
              },
            ],
      );
      const notices = await h.ctx.sql.query('SELECT code FROM in_app_notifications WHERE event_key = $1', [seat.id]);
      expect(notices.rows).toEqual(!autoRenew && recipient ? [{ code: 'WORKSPACE_EMERGENCY_SEAT_ENDED' }] : []);
    },
  );

  it('VD-14 reports emergency occupancy when recording a smaller next period without line inputs', async () => {
    pretendBusinessToday(h.ctx.app, '2027-12-05');
    try {
      const fixture = await emergencySeatFixture(h.ctx.sql);
      await h.ctx.sql.query(
        `UPDATE subscriptions SET responsible_it_admin_employee_id = $2, billing_cycle = 'ANNUAL',
                                  commitment_term_months = 12, renewal_date = '2027-12-31', notice_deadline = '2027-12-24'
          WHERE id = $1`,
        [fixture.subscriptionId, h.it1.employeeId],
      );
      const {
        rows: [seat],
      } = await insertEmergencySeat(h.ctx.sql, fixture);
      const response = await h.propose({
        subscriptionId: fixture.subscriptionId,
        choice: 'RENEW',
        proposedQuantity: 3,
        outcome: 'DIFFERENT',
        evidenceDocumentIds: [await h.renewalEvidence()],
        nextPeriod: {
          billingCycle: 'ANNUAL',
          purchasedQuantity: 2,
          unitPrice: { amount: '1000000', currency: 'VND' },
          autoRenew: true,
          allowsMidTermReduction: false,
          startDate: '2028-01-01',
          endDate: '2028-12-31',
          noticeDeadline: '2028-12-01',
        },
      });

      expect(response.status).toBe(409);
      expect(h.codeOf(response)).toBe('SUBSCRIPTION_RENEWAL.EXCESS_NOT_REVOKED');
      expect(h.detailsOf(response)).toMatchObject({ seatsInUse: 3, quantity: 2, emergencySeats: 1 });
      expect(
        (await h.ctx.sql.query('SELECT id FROM subscriptions WHERE renewed_from_id = $1', [fixture.subscriptionId]))
          .rows,
      ).toEqual([]);
      expect(
        (
          await h.ctx.sql.query('SELECT valid_until, end_reason FROM workspace_emergency_seats WHERE id = $1', [
            seat.id,
          ])
        ).rows,
      ).toEqual([{ valid_until: null, end_reason: null }]);
    } finally {
      jest.restoreAllMocks();
    }
  });
});
