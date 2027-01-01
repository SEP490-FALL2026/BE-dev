import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { createActivatedAccount } from '../../support/api-accounts';
import { insertLegacySubscription } from '../../support/builders/legacy-subscription.builder';
import { SubscriptionHttpHarness, type SubscriptionWire } from '../../support/subscription-http-harness';

interface PoolWire extends SubscriptionWire {
  commitmentTermMonths: number | null;
  responsibleItAdminEmployeeId: string | null;
  vendorMinimumSeats: number | null;
  isPrimaryForPlan: boolean;
}

/**
 * The fields a subscription of the shared pool carries (QĐ-103d(2), QĐ-103e, QĐ-103v(4), QĐ-104d(3)), over HTTP on real PostgreSQL: the
 * commitment, the K1 plan, the IT Admin who answers for it, the billing cycle that is no longer written, the minimum of the vendor,
 * and the subscription that prices its plan. What is already stored is read and changed as before, with a warning.
 */
describe('the shared-pool fields of a subscription over HTTP (integration, real PostgreSQL)', () => {
  const h = new SubscriptionHttpHarness();
  const { dataOf, codeOf, today, plan, create, patch, get, complete, n } = h;

  const BASE = {
    kind: 'TERM',
    purchasedQuantity: 5,
    unitPrice: { amount: '250000', currency: 'VND' },
    startDate: '2026-03-15',
    endDate: '2027-03-14',
  };
  const stored = async (id: string) =>
    (
      await h.ctx.sql.query<{
        commitment: number | null;
        responsible: string | null;
        primary: boolean;
        cycle: string | null;
      }>(
        `SELECT commitment_term_months AS commitment, responsible_it_admin_employee_id AS responsible,
                is_primary_for_plan AS "primary", billing_cycle AS cycle FROM subscriptions WHERE id = $1`,
        [id],
      )
    ).rows[0];

  beforeAll(async () => {
    await h.start();
  }, 120000);

  // The clock the harness pretends is restored after each test, so each one sets the day its price is recorded on.
  beforeEach(() => {
    today('2026-03-15');
  });

  afterEach(() => h.afterEach());

  afterAll(async () => {
    await h.stop();
  });

  describe('the commitment and the billing cycle (R-G01, R-E01, Q-09)', () => {
    it('stores a year paid by the month, a year paid by the year and a month paid by the month; a perpetual purchase is refused as a license lot', async () => {
      const { planId } = await plan();
      const yearByMonth = dataOf<PoolWire>(
        await create({ ...BASE, planId, billingCycle: 'MONTHLY', commitmentTermMonths: 12 }).expect(201),
      );
      const yearByYear = dataOf<PoolWire>(
        await create({ ...BASE, planId: (await plan()).planId, billingCycle: 'ANNUAL' }).expect(201),
      );
      const monthByMonth = dataOf<PoolWire>(
        await create({ ...BASE, planId: (await plan()).planId, billingCycle: 'MONTHLY' }).expect(201),
      );

      expect(yearByMonth).toMatchObject({ status: 'ACTIVE', billingCycle: 'MONTHLY', commitmentTermMonths: 12 });
      expect(yearByYear).toMatchObject({ status: 'ACTIVE', billingCycle: 'ANNUAL', commitmentTermMonths: 12 });
      expect(monthByMonth).toMatchObject({ status: 'ACTIVE', billingCycle: 'MONTHLY', commitmentTermMonths: 1 });
      const licensed = await plan({ kind: 'LICENSED', type: 'K4' });
      expect(
        codeOf(
          await create({
            ...BASE,
            planId: licensed.planId,
            kind: 'PERPETUAL',
            endDate: undefined,
            commitmentTermMonths: 12,
          }).expect(422),
        ),
        // QĐ-115n: a perpetual purchase is a license lot, never a subscription: the kind is judged before the commitment.
      ).toBe('VALIDATION_ERROR');
    });

    it('refuses a term that becomes active with no commitment, and a month paid by the year; a draft may wait', async () => {
      const { planId } = await plan();
      const before = await n('subscriptions');

      const missing = await create({ ...BASE, planId, billingCycle: 'ANNUAL', commitmentTermMonths: undefined }).expect(
        422,
      );
      const longer = await create({ ...BASE, planId, billingCycle: 'ANNUAL', commitmentTermMonths: 1 }).expect(422);

      expect(codeOf(missing)).toBe('SUBSCRIPTION.COMMITMENT_TERM_REQUIRED');
      expect(codeOf(longer)).toBe('SUBSCRIPTION.BILLING_LONGER_THAN_COMMITMENT');
      expect(await n('subscriptions')).toBe(before);
      const draft = dataOf<PoolWire>(
        await create({
          planId,
          kind: 'TERM',
          purchasedQuantity: 1,
          billingCycle: 'ANNUAL',
          commitmentTermMonths: undefined,
        }).expect(201),
      );
      expect(draft).toMatchObject({ status: 'DRAFT', commitmentTermMonths: null });
    });

    it('QĐ-115m: a K1 plan has no subscription, whatever the cycle and the commitment a declaration names', async () => {
      const { planId } = await plan({ type: 'K1', pricing: 'FLAT_RATE' });
      const before = await n('subscriptions');

      for (const body of [
        { billingCycle: 'MONTHLY', commitmentTermMonths: 12 },
        { billingCycle: 'ANNUAL' },
        { billingCycle: 'MONTHLY' },
      ]) {
        expect(codeOf(await create({ ...BASE, planId, ...body }).expect(422))).toBe('SUBSCRIPTION_LINE.PLAN_NOT_K2');
      }
      expect(await n('subscriptions')).toBe(before);
    });

    it('Q-09: a new write names only MONTHLY or ANNUAL, and a stored quarterly cycle is read with a warning and changed as before', async () => {
      const { planId } = await plan();

      // QĐ-115o: the body names MONTHLY or ANNUAL only, so any other cycle is a body the validation refuses.
      expect(codeOf(await create({ ...BASE, planId, billingCycle: 'QUARTERLY' }).expect(422))).toBe('VALIDATION_ERROR');
      expect(codeOf(await create({ ...BASE, planId, billingCycle: 'OTHER' }).expect(422))).toBe('VALIDATION_ERROR');
      const old = dataOf<PoolWire>(await create({ ...BASE, planId, billingCycle: 'ANNUAL' }).expect(201));
      await h.ctx.sql.query(`UPDATE subscriptions SET billing_cycle = 'QUARTERLY' WHERE id = $1`, [old.id]);

      const read = dataOf<PoolWire>(await get(old.id).expect(200));
      // The seats are not written by the subscription any more (QĐ-115f): another field stands for the change.
      const changed = dataOf<PoolWire>(await patch(old.id, { vendorMinimumSeats: 6 }).expect(200));
      const refused = await patch(old.id, { billingCycle: 'OTHER' }).expect(422);

      expect(read).toMatchObject({ billingCycle: 'QUARTERLY', warnings: ['BILLING_CYCLE_LEGACY'] });
      expect(changed).toMatchObject({ billingCycle: 'QUARTERLY', vendorMinimumSeats: 6 });
      expect(codeOf(refused)).toBe('VALIDATION_ERROR');
    });
  });

  describe('the IT Admin who answers for the subscription (R-E03)', () => {
    it('is the IT Admin who declares, who must work and sign in as one; a declaration cannot name another person (QĐ-118f)', async () => {
      const { planId } = await plan();
      const body = { ...BASE, planId, billingCycle: 'ANNUAL' };

      // The person who answers is the one who declares: a body that names one is refused as an unknown field, whoever is named.
      for (const named of [h.employee.employeeId, randomUUID()]) {
        expect(codeOf(await create({ ...body, responsibleItAdminEmployeeId: named }).expect(422))).toBe(
          'VALIDATION_ERROR',
        );
      }
      await h.ctx.sql.query(`UPDATE employees SET work_state = 'ON_LONG_LEAVE' WHERE id = $1`, [h.it1.employeeId]);
      try {
        expect(codeOf(await create(body).expect(422))).toBe('SUBSCRIPTION.RESPONSIBLE_NOT_IT_ADMIN');
      } finally {
        await h.ctx.sql.query(`UPDATE employees SET work_state = 'WORKING' WHERE id = $1`, [h.it1.employeeId]);
      }
      expect(dataOf<PoolWire>(await create(body).expect(201))).toMatchObject({
        status: 'ACTIVE',
        responsibleItAdminEmployeeId: h.it1.employeeId,
        warnings: [],
      });
    });

    it('QĐ-118f: a new subscription is answered for by the IT Admin who declares it, whoever the application names', async () => {
      const second = await createActivatedAccount(h.ctx, h.seed, {
        code: 'E-IT-DEF',
        email: 'it-def@acme.vn',
        role: 'IT_ADMIN',
        admin: h.admin,
      });
      const { planId, applicationId } = await plan();
      const body = { ...BASE, planId, billingCycle: 'ANNUAL' };
      const setApplicationResponsible = (employeeId: string | null) =>
        h.ctx.sql.query(`UPDATE applications SET responsible_it_admin_employee_id = $2 WHERE id = $1`, [
          applicationId,
          employeeId,
        ]);

      await setApplicationResponsible(second.employeeId);
      const declaredByIt1 = dataOf<PoolWire>(await create(body).expect(201));
      expect(await stored(declaredByIt1.id)).toMatchObject({ responsible: h.it1.employeeId });
      // One live subscription of a plan per workspace (W3-14): the next declarations are of plans of their own.
      const declaredBySecond = dataOf<PoolWire>(
        await create({ ...body, planId: (await plan()).planId }, second).expect(201),
      );
      expect(await stored(declaredBySecond.id)).toMatchObject({ responsible: second.employeeId });

      // A draft has the declarer too, whoever the application names.
      await setApplicationResponsible(null);
      const draft = dataOf<PoolWire>(
        await create({ lines: [{ planId: (await plan()).planId, quantity: 1 }] }).expect(201),
      );
      expect(await stored(draft.id)).toMatchObject({ responsible: h.it1.employeeId });

      // Only a declaration is judged: a subscription that exists keeps its person when the application changes hands.
      await setApplicationResponsible(second.employeeId);
      expect(await stored(declaredByIt1.id)).toMatchObject({ responsible: h.it1.employeeId });
    });

    it('is needed to complete a draft, and a draft may be given the person before it', async () => {
      const { planId, applicationId } = await plan();
      // A draft that names nobody and whose application names nobody either (BB-3): otherwise it would take the application's IT Admin.
      await h.ctx.sql.query(`UPDATE applications SET responsible_it_admin_employee_id = NULL WHERE id = $1`, [
        applicationId,
      ]);
      // A stored draft whose data is whole and that names nobody, as an earlier release stored one (no route leaves one now).
      const draft = { id: await h.wholeDraft(planId, { responsible: null, day: '2026-03-16' }) };

      expect(codeOf(await complete(draft.id).expect(422))).toBe('SUBSCRIPTION.RESPONSIBLE_REQUIRED');
      // Only the Super Admin names the person who answers (QĐ-118f): the update of the subscription takes no such field.
      expect(codeOf(await patch(draft.id, { responsibleItAdminEmployeeId: h.it1.employeeId }).expect(422))).toBe(
        'VALIDATION_ERROR',
      );
      await request(h.server())
        .post(`/api/v1/subscriptions/${draft.id}/responsible-it-admin`)
        .set({ Authorization: `Bearer ${h.admin}` })
        .send({ employeeId: h.it1.employeeId, reason: 'The draft needs the person who answers' })
        .expect(200);
      expect(dataOf<PoolWire>(await complete(draft.id).expect(200))).toMatchObject({
        status: 'ACTIVE',
        responsibleItAdminEmployeeId: h.it1.employeeId,
      });
      today('2026-03-15');
    });

    describe('is judged again when a draft becomes active, whoever was named (F-001)', () => {
      let second: Awaited<ReturnType<typeof createActivatedAccount>>;

      beforeAll(async () => {
        second = await createActivatedAccount(h.ctx, h.seed, {
          code: 'E-IT2',
          email: 'it2@acme.vn',
          role: 'IT_ADMIN',
          admin: h.admin,
        });
      });

      /** A stored draft whose data is whole and that names the second IT Admin (no route leaves one now: a price in dong waits for no rate). */
      const waitingForRate = async (day: string) => {
        const { planId } = await plan();

        return { id: await h.wholeDraft(planId, { responsible: second.employeeId, day }) };
      };
      const restore = async () => {
        await h.ctx.sql.query(`UPDATE role_grants SET revoked_at = NULL WHERE app_user_id = $1`, [second.appUserId]);
        await h.ctx.sql.query(`UPDATE employees SET status = 'ACTIVE', work_state = 'WORKING' WHERE id = $1`, [
          second.employeeId,
        ]);
      };
      const revokeRole = () =>
        h.ctx.sql.query(`UPDATE role_grants SET revoked_at = now() WHERE app_user_id = $1 AND role = 'IT_ADMIN'`, [
          second.appUserId,
        ]);
      const leave = () =>
        h.ctx.sql.query(`UPDATE employees SET status = 'TERMINATED', work_state = 'LEFT' WHERE id = $1`, [
          second.employeeId,
        ]);

      it.each([
        ['lost the IT Admin role', revokeRole, '2026-03-17'],
        ['left', leave, '2026-03-19'],
      ])('refuses to complete a draft whose named person %s', async (_name, change, day) => {
        const draft = await waitingForRate(day);
        await change();
        try {
          expect(codeOf(await complete(draft.id).expect(422))).toBe('SUBSCRIPTION.RESPONSIBLE_NOT_IT_ADMIN');
          expect(dataOf<PoolWire>(await get(draft.id).expect(200)).status).toBe('DRAFT');
        } finally {
          await restore();
        }
        expect(dataOf<PoolWire>(await complete(draft.id).expect(200)).status).toBe('ACTIVE');
      });

      it('lets the Super Admin change the person who answers alone on an old K1 subscription whose cycle is no longer accepted (F-009, QĐ-118f)', async () => {
        // A K1 subscription is no longer declared (QĐ-115m): one of before is a row, and the change of its person is the route of the Super Admin.
        const { planId } = await plan({ type: 'K1', pricing: 'FLAT_RATE' });
        const oldId = await insertLegacySubscription(
          h.ctx,
          {
            planId,
            kind: 'TERM',
            billingCycle: 'ANNUAL',
            commitmentTermMonths: 1,
            startDate: '2026-03-15',
            unitPrice: { amount: '250000', currency: 'VND' },
          },
          h.it1.employeeId,
        );
        await h.ctx.sql.query(
          `UPDATE subscriptions SET responsible_it_admin_employee_id = NULL, commitment_term_months = 1 WHERE id = $1`,
          [oldId],
        );

        const changed = dataOf<PoolWire>(
          await request(h.server())
            .post(`/api/v1/subscriptions/${oldId}/responsible-it-admin`)
            .set({ Authorization: `Bearer ${h.admin}` })
            .send({ employeeId: h.it1.employeeId, reason: 'The old subscription had nobody' })
            .expect(200),
        );

        expect(changed).toMatchObject({ responsibleItAdminEmployeeId: h.it1.employeeId, billingCycle: 'ANNUAL' });
        // Naming the cycle again judges the combination as a new write would.
        expect(codeOf(await patch(oldId, { billingCycle: 'ANNUAL' }).expect(422))).toBe(
          'SUBSCRIPTION.BILLING_LONGER_THAN_COMMITMENT',
        );
      });
    });

    it('is left empty on data older than the rule: it is read and changed as before, with a warning', async () => {
      const { planId } = await plan();
      const old = dataOf<PoolWire>(await create({ ...BASE, planId, billingCycle: 'ANNUAL' }).expect(201));
      await h.ctx.sql.query(`UPDATE subscriptions SET responsible_it_admin_employee_id = NULL WHERE id = $1`, [old.id]);

      const read = dataOf<PoolWire>(await get(old.id).expect(200));
      // The seats are not written by the subscription any more (QĐ-115f): another field stands for the change.
      const changed = dataOf<PoolWire>(await patch(old.id, { vendorMinimumSeats: 7 }).expect(200));

      expect(read).toMatchObject({ responsibleItAdminEmployeeId: null, warnings: ['RESPONSIBLE_MISSING'] });
      expect(changed).toMatchObject({ vendorMinimumSeats: 7, warnings: ['RESPONSIBLE_MISSING'] });
    });
  });

  describe('the minimum of the vendor', () => {
    it('is a positive number of seats, even one above the seats bought, and can be cleared', async () => {
      const { planId } = await plan();
      const zero = await create({ ...BASE, planId, billingCycle: 'ANNUAL', vendorMinimumSeats: 0 }).expect(422);

      expect(codeOf(zero)).toBe('VALIDATION_ERROR');
      const created = dataOf<PoolWire>(
        await create({ ...BASE, planId, billingCycle: 'ANNUAL', purchasedQuantity: 3, vendorMinimumSeats: 5 }).expect(
          201,
        ),
      );
      expect(created).toMatchObject({ purchasedQuantity: 3, vendorMinimumSeats: 5 });
      expect(
        dataOf<PoolWire>(await patch(created.id, { vendorMinimumSeats: null }).expect(200)).vendorMinimumSeats,
      ).toBeNull();
      expect(codeOf(await patch(created.id, { vendorMinimumSeats: 0 }).expect(422))).toBe('VALIDATION_ERROR');
    });
  });
});
