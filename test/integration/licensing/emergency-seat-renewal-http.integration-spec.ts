import { emergencySeatFixture, insertEmergencySeat } from '../../support/emergency-seat-db';
import { pretendBusinessToday } from '../../support/pretend-today';
import { RenewalHarness } from '../../support/renewal-harness';

describe('recording a renewal with an emergency seat over HTTP', () => {
  const h = new RenewalHarness();

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
  }, 300_000);

  afterAll(async () => h.stop());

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
