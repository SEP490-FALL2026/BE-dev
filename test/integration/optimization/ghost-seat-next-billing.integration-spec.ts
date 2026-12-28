import request from 'supertest';
import { UsageRulesService } from '../../../src/modules/optimization/usage-rules/usage-rules.service';
import { declareApplication, declarePlan, declareSubscription } from '../../support/builders/catalog.builder';
import { pretendBusinessToday } from '../../support/pretend-today';
import { UsageHarness } from '../../support/vendor-usage-harness';

const h = new UsageHarness();

describe('K2 1-month commitment potentialSaving NEXT_BILLING schedule (integration, real PostgreSQL; VD-I7b)', () => {
  beforeAll(async () => {
    await h.start();
  }, 240000);

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await h.stop();
  }, 120000);

  it('VD-I7b: computes NEXT_BILLING and realisableOn 2027-01-01 for a 1-month K2 commitment', async () => {
    pretendBusinessToday(h.ctx.app, '2026-12-20');
    const applicationId = await declareApplication(h.ctx, h.it1.accessToken, {
      name: h.unique('K2MonthlyApp'),
      kind: 'SAAS',
      vendorName: h.unique('K2MonthlyVendor'),
      dataSensitivity: 'LOW',
    });
    const planId = await declarePlan(h.ctx, h.it1.accessToken, {
      applicationId,
      name: h.unique('K2MonthlyPlan'),
      provisioningType: 'K2',
      pricingModel: 'PER_SEAT',
      controlLevel: 'FULL',
    });
    const subscriptionId = await declareSubscription(h.ctx, h.it1.accessToken, {
      planId,
      kind: 'TERM',
      unitPrice: { amount: '1000000', currency: 'VND' },
      billingCycle: 'MONTHLY',
      commitmentTermMonths: 1,
      startDate: '2026-09-01',
      endDate: '2027-04-01',
      autoRenew: true,
      purchasedQuantity: 10,
    });

    await h.seatsOn(subscriptionId, [
      { code: 'NB0', grantedOn: '2026-09-01' },
      { code: 'NB1', grantedOn: '2026-09-01' },
    ]);
    const source = await h.source(applicationId, { evidenceDirection: 'POSITIVE_AND_NEGATIVE' });
    await h.confirmed(source.id, h.report(['email', 'last_active'], [['nb1@acme.vn', '2026-12-18']]), {
      coverageFrom: '2026-09-05',
      coverageTo: '2026-12-19',
    });

    await h.ctx.app.get(UsageRulesService).runNow(new Date('2026-12-20T09:00:00.000Z'));

    const empNb0 = await h.person('NB0');
    const { rows } = await h.ctx.sql.query<{ id: string }>(
      `SELECT id FROM ghost_seat_recommendations WHERE employee_id = $1 AND application_id = $2`,
      [empNb0, applicationId],
    );
    expect(rows).toHaveLength(1);

    const detail = await request(h.server())
      .get(`/api/v1/ghost-seat-recommendations/${rows[0].id}`)
      .set(h.as(h.it1))
      .expect(200);
    expect(
      h.dataOf<{
        recommendation: {
          potentialSaving: {
            monthlyAmountMinor: string | null;
            amountAtPointMinor: string | null;
            currency: string | null;
            realisableOn: string | null;
            realisableAt: string;
          } | null;
        };
      }>(detail).recommendation.potentialSaving,
    ).toEqual({
      monthlyAmountMinor: '1000000',
      amountAtPointMinor: '1000000',
      currency: 'VND',
      realisableOn: '2027-01-01',
      realisableAt: 'NEXT_BILLING',
    });
  });
});
