import { SubscriptionPeriodApi } from '../../../src/modules/catalog/public/subscription-period.api';
import { SubscriptionRenewalAutoService } from '../../../src/modules/licensing/subscription-renewal/lines/subscription-renewal-auto.service';
import { SubscriptionRenewalSeatRepo } from '../../../src/modules/licensing/subscription-renewal/subscription-renewal-seat.repo';
import { OrganizationReadApi } from '../../../src/modules/organization/public/organization-read.api';
import { buildActivatedAccount } from '../../support/builders/account.builder';
import { emergencySeatFixture, insertEmergencySeat } from '../../support/emergency-seat-db';
import { pretendBusinessToday } from '../../support/pretend-today';
import { RenewalHarness } from '../../support/renewal-harness';

describe('the renewal recheck after probing people and dates', () => {
  const h = new RenewalHarness();
  const manualDay = '2027-12-05';
  const jobDay = '2028-01-02';
  const nextStart = '2028-01-01';
  beforeAll(async () => {
    await h.start();
    await h.withApprover();
  }, 240_000);
  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => h.stop());

  async function prepare(autoRenew: boolean, today: string) {
    pretendBusinessToday(h.ctx.app, today);
    const fixture = await emergencySeatFixture(h.ctx.sql);
    await insertEmergencySeat(h.ctx.sql, fixture);
    await h.ctx.sql.query(
      `UPDATE subscriptions SET responsible_it_admin_employee_id = $2, auto_renew = $3, billing_cycle = 'ANNUAL',
          commitment_term_months = 12, renewal_date = '2028-01-01', notice_deadline = '2027-12-24' WHERE id = $1`,
      [fixture.subscriptionId, h.it1.employeeId, autoRenew],
    );
    return fixture;
  }

  async function auto(subscriptionId: string) {
    const [period] = await h.ctx.app.get(SubscriptionPeriodApi).getPeriods([subscriptionId]);
    if (!period.adjustment) throw new Error('Expected a renewal adjustment');
    return h.ctx.app.get(SubscriptionRenewalAutoService).handlePassedRenewalDay({
      organizationId: h.seed.organizationId,
      today: jobDay,
      period,
      adjustment: period.adjustment,
      kind: period.autoRenew ? 'AUTO_RENEWAL_INCIDENT' : 'EXPIRY_MARKED',
      people: { itAdmin: h.it1.employeeId, finance: h.finance.employeeId, approver: null, superAdmin: null },
    });
  }

  it.each(['one-step record', 'automatic renewal'] as const)(
    'VD-37 retries the %s after the responsible employee changes between reads',
    async (mode) => {
      const manual = mode === 'one-step record';
      const { subscriptionId } = await prepare(!manual, manual ? manualDay : jobDay);
      const tag = manual ? 'manual' : 'automatic';
      const { employeeId: newOwner } = await buildActivatedAccount(h.ctx, h.seed, {
        code: `VD37-${tag}`,
        email: `vd37-${tag}@acme.vn`,
        role: 'IT_ADMIN',
      });
      const repo = h.ctx.app.get(SubscriptionRenewalSeatRepo);
      const read = repo.notEndedBy.bind(repo);
      let changed = false;
      jest.spyOn(repo, 'notEndedBy').mockImplementation(async (id, cutoff, tx) => {
        const result = await read(id, cutoff, tx);
        if (!changed && id === subscriptionId) {
          changed = true;
          await h.ctx.sql.query('UPDATE subscriptions SET responsible_it_admin_employee_id = $2 WHERE id = $1', [
            subscriptionId,
            newOwner,
          ]);
        }
        return result;
      });
      const locks = jest.spyOn(h.ctx.app.get(OrganizationReadApi), 'lockEmployeesForKeyShare');
      if (manual) {
        const response = await h
          .propose({
            subscriptionId,
            choice: 'RENEW',
            proposedQuantity: 3,
            outcome: 'AS_DECIDED',
            nextPeriod: {
              billingCycle: 'ANNUAL',
              startDate: nextStart,
              endDate: '2028-12-31',
              purchasedQuantity: 3,
              unitPrice: { amount: '1000000', currency: 'VND' },
              autoRenew: false,
              allowsMidTermReduction: false,
            },
          })
          .expect(403);
        expect(h.codeOf(response)).toBe('SUBSCRIPTION_RENEWAL.NOT_RESPONSIBLE');
      } else {
        expect(await auto(subscriptionId)).toBe(true);
      }
      expect(locks).toHaveBeenCalledTimes(2);
      expect(locks.mock.calls[0][1]).toContain(h.it1.employeeId);
      expect(locks.mock.calls[0][1]).not.toContain(newOwner);
      expect(locks.mock.calls[1][1]).toContain(newOwner);
      expect(locks.mock.calls[1][0]).not.toBe(locks.mock.calls[0][0]);
    },
  );

  it.each(['disable auto-renewal', 'enable auto-renewal', 'postpone renewal'] as const)(
    'VD-37 job rechecks the period when another write will %s before the lock',
    async (mode) => {
      const enabledLater = mode === 'enable auto-renewal';
      const postponed = mode === 'postpone renewal';
      const { subscriptionId } = await prepare(!enabledLater, jobDay);
      const periods = h.ctx.app.get(SubscriptionPeriodApi);
      const lock = periods.lockPeriod.bind(periods);
      const attempts = jest.spyOn(periods, 'lockPeriod').mockImplementationOnce(async (tx, id) => {
        if (postponed) {
          await h.ctx.sql.query(
            "UPDATE subscriptions SET renewal_date = '2028-02-01', end_date = '2028-01-31', notice_deadline = '2028-01-24' WHERE id = $1",
            [id],
          );
        } else {
          await h.ctx.sql.query('UPDATE subscriptions SET auto_renew = $2 WHERE id = $1', [id, enabledLater]);
        }
        return lock(tx, id);
      });
      const people = jest.spyOn(h.ctx.app.get(OrganizationReadApi), 'lockEmployeesForKeyShare');
      const recorded = await auto(subscriptionId).catch((error: unknown) => error);
      expect(recorded).toBe(!postponed);
      const { rows } = await h.ctx.sql.query('SELECT id FROM subscriptions WHERE renewed_from_id = $1', [
        subscriptionId,
      ]);
      expect(rows).toHaveLength(enabledLater ? 1 : 0);
      expect(attempts).toHaveBeenCalledTimes(enabledLater ? 2 : 1);
      if (enabledLater) expect(people.mock.calls[0][1]).toContain(h.it1.employeeId);
      if (postponed) {
        const events = await h.ctx.sql.query('SELECT id FROM subscription_deadline_events WHERE subscription_id = $1', [
          subscriptionId,
        ]);
        expect(events.rows).toEqual([]);
      }
    },
  );
});
