import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { PlanReferenceCommitmentNotApplicableError } from '../../../src/modules/catalog/plan/plan.errors';
import { SubscriptionLinePlanNotK2Error } from '../../../src/modules/catalog/subscription-line/subscription-line.errors';
import { PlanService } from '../../../src/modules/catalog/plan/plan.service';
import { SubscriptionChangeService } from '../../../src/modules/catalog/subscription/subscription-change.service';
import {
  SubscriptionPriceMismatchError,
  SubscriptionPriceOnLinesError,
  SubscriptionStaleError,
} from '../../../src/modules/catalog/subscription/subscription.errors';
import { SubscriptionService } from '../../../src/modules/catalog/subscription/subscription.service';
import { bodyOf } from '../../support/api-body';
import { bearer, createHttpContractApp, principal } from '../../support/http-contract-app';

const ID = '3f0c7d54-9e1b-4f6a-8d2c-5b7a1e9c0d11';
const BASE_CREATE = {
  lines: [{ planId: ID, quantity: 10, monthlyUnitPrice: { amount: '500000', currency: 'VND' } }],
  billingCycle: 'ANNUAL',
  commitmentTermMonths: 12,
  startDate: '2026-01-01',
};

describe('W3-02 & W3-03 catalog HTTP contract cases (e2e, no database)', () => {
  let app: INestApplication<App>;
  const declare = jest.fn();
  const update = jest.fn();
  const planDeclare = jest.fn();

  beforeAll(async () => {
    app = await createHttpContractApp({
      overrides: [
        { token: SubscriptionService, useValue: { declare } },
        { token: SubscriptionChangeService, useValue: { update } },
        { token: PlanService, useValue: { declare: planDeclare } },
      ],
    });
  });

  afterAll(async () => {
    await app?.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it.each(['QUARTERLY', 'OTHER'] as const)(
    'POST /subscriptions rejects billingCycle %s with 422 VALIDATION_ERROR before reaching service',
    async (billingCycle) => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/subscriptions')
        .set('Authorization', bearer(principal(['IT_ADMIN'])))
        .send({ ...BASE_CREATE, billingCycle })
        .expect(422);

      expect(bodyOf(response).error.code).toBe('VALIDATION_ERROR');
      expect(declare).not.toHaveBeenCalled();
    },
  );

  it.each(['QUARTERLY', 'OTHER'] as const)(
    'PATCH /subscriptions/:id rejects billingCycle %s with 422 VALIDATION_ERROR before reaching service',
    async (billingCycle) => {
      const response = await request(app.getHttpServer())
        .patch(`/api/v1/subscriptions/${ID}`)
        .set('Authorization', bearer(principal(['IT_ADMIN'])))
        .send({ billingCycle })
        .expect(422);

      expect(bodyOf(response).error.code).toBe('VALIDATION_ERROR');
      expect(update).not.toHaveBeenCalled();
    },
  );

  it('POST /subscriptions rejects a top-level unitPrice before reaching the service', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/subscriptions')
      .set('Authorization', bearer(principal(['IT_ADMIN'])))
      .send({ ...BASE_CREATE, unitPrice: { amount: '6000001', currency: 'VND' } })
      .expect(422);

    expect(bodyOf(response).error.code).toBe('VALIDATION_ERROR');
    expect(declare).not.toHaveBeenCalled();
  });

  it('PATCH /subscriptions/:id maps SubscriptionPriceMismatchError to 422 SUBSCRIPTION.PRICE_MISMATCH', async () => {
    update.mockRejectedValueOnce(new SubscriptionPriceMismatchError(6_000_000n));

    const response = await request(app.getHttpServer())
      .patch(`/api/v1/subscriptions/${ID}`)
      .set('Authorization', bearer(principal(['IT_ADMIN'])))
      .send({
        monthlyUnitPrice: { amount: '500000', currency: 'VND' },
        unitPrice: { amount: '6000001', currency: 'VND' },
      })
      .expect(422);

    expect(bodyOf(response).error).toMatchObject({
      code: 'SUBSCRIPTION.PRICE_MISMATCH',
      details: { expectedUnitPrice: { amount: '6000000', currency: 'VND' } },
    });
  });

  it('PATCH /subscriptions/:id on stale expectedUpdatedAt returns 409 SUBSCRIPTION.STALE', async () => {
    const current = new Date('2026-11-25T10:00:00.000Z');
    update.mockRejectedValueOnce(new SubscriptionStaleError(current));

    const response = await request(app.getHttpServer())
      .patch(`/api/v1/subscriptions/${ID}`)
      .set('Authorization', bearer(principal(['IT_ADMIN'])))
      .send({ autoRenew: false, expectedUpdatedAt: '2026-11-25T09:00:00.000Z' })
      .expect(409);

    expect(bodyOf(response).error).toMatchObject({
      code: 'SUBSCRIPTION.STALE',
      details: { currentUpdatedAt: current.toISOString() },
    });
  });

  it.each([
    { purchasedQuantity: 11 },
    { quantityChangeReason: 'New seats' },
    { isPrimaryForPlan: true },
    { workspaceId: ID },
  ])('PATCH /subscriptions/:id refuses retired fields %j before the service runs', async (body) => {
    const response = await request(app.getHttpServer())
      .patch(`/api/v1/subscriptions/${ID}`)
      .set('Authorization', bearer(principal(['IT_ADMIN'])))
      .send(body)
      .expect(422);
    expect(bodyOf(response).error.code).toBe('VALIDATION_ERROR');
    expect(update).not.toHaveBeenCalled();
  });

  it('PATCH /subscriptions/:id on a lined period answers 409 SUBSCRIPTION.PRICE_ON_LINES', async () => {
    update.mockRejectedValueOnce(new SubscriptionPriceOnLinesError());

    const response = await request(app.getHttpServer())
      .patch(`/api/v1/subscriptions/${ID}`)
      .set('Authorization', bearer(principal(['IT_ADMIN'])))
      .send({ monthlyUnitPrice: { amount: '500000', currency: 'VND' }, expectedUpdatedAt: '2026-11-25T09:00:00.000Z' })
      .expect(409);

    expect(bodyOf(response).error.code).toBe('SUBSCRIPTION.PRICE_ON_LINES');
    expect(bodyOf(response).error.message).toContain('/subscription-lines/{id}');
  });

  it('POST /subscriptions for a plan of personal accounts answers 422 SUBSCRIPTION_LINE.PLAN_NOT_K2', async () => {
    declare.mockRejectedValueOnce(new SubscriptionLinePlanNotK2Error());

    const response = await request(app.getHttpServer())
      .post('/api/v1/subscriptions')
      .set('Authorization', bearer(principal(['IT_ADMIN'])))
      .send(BASE_CREATE)
      .expect(422);

    expect(bodyOf(response).error.code).toBe('SUBSCRIPTION_LINE.PLAN_NOT_K2');
  });

  it('POST /subscriptions with kind PERPETUAL answers 422 VALIDATION_ERROR', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/subscriptions')
      .set('Authorization', bearer(principal(['IT_ADMIN'])))
      .send({
        planId: ID,
        kind: 'PERPETUAL',
        unitPrice: { amount: '1000000', currency: 'VND' },
        startDate: '2026-01-01',
      })
      .expect(422);

    expect(bodyOf(response).error.code).toBe('VALIDATION_ERROR');
  });

  it('POST /plans maps PlanReferenceCommitmentNotApplicableError to 422 PLAN.REFERENCE_COMMITMENT_NOT_APPLICABLE', async () => {
    planDeclare.mockRejectedValueOnce(new PlanReferenceCommitmentNotApplicableError());

    const response = await request(app.getHttpServer())
      .post('/api/v1/plans')
      .set('Authorization', bearer(principal(['IT_ADMIN'])))
      .send({
        applicationId: ID,
        name: 'Desktop',
        provisioningType: 'K4',
        controlLevel: 'FULL',
        referenceCommitmentMonths: 12,
      })
      .expect(422);

    expect(bodyOf(response).error.code).toBe('PLAN.REFERENCE_COMMITMENT_NOT_APPLICABLE');
  });
});
