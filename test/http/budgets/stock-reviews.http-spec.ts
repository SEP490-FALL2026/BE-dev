import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { StockReviewMonthNotEndedError } from '../../../src/modules/budgets/stock-review/stock-review.errors';
import { StockReviewService } from '../../../src/modules/budgets/stock-review/stock-review.service';
import { bodyOf } from '../../support/api-body';
import { bearer, createHttpContractApp, principal } from '../../support/http-contract-app';

const PATH = '/api/v1/stock-reviews';
const APRIL = { year: 2026, month: 4 };

/** The route of the stock review (budget-lite H4, AC-13): who may call it, what the query carries and the unended month (e2e, no database). */
describe('GET /stock-reviews (e2e, no database)', () => {
  let app: INestApplication<App>;
  const list = jest.fn();
  const get = (query: object, roles: string[] = ['FINANCE']) =>
    request(app.getHttpServer())
      .get(PATH)
      .query(query)
      .set('Authorization', bearer(principal(roles)));

  beforeAll(async () => {
    app = await createHttpContractApp({ overrides: [{ token: StockReviewService, useValue: { list } }] });
  });

  afterAll(async () => {
    await app?.close();
  });

  it('lets only Finance and the IT Admin read it', async () => {
    for (const roles of [['MANAGER'], ['EMPLOYEE'], ['SPENDING_APPROVER'], ['SUPER_ADMIN']]) {
      const response = await get(APRIL, roles).expect(403);

      expect(bodyOf(response).error.code).toBe('AUTHORIZATION.FORBIDDEN');
    }
    expect(list).not.toHaveBeenCalled();
  });

  it('refuses a query without a month or with an unknown key before reading anything', async () => {
    for (const query of [
      {},
      { year: 2026 },
      { year: 2026, month: 13 },
      { ...APRIL, pageSize: 101 },
      { ...APRIL, x: 1 },
    ]) {
      const response = await get(query).expect(422);

      expect(bodyOf(response).error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('answers 422 VALIDATION_ERROR for a month that has not ended', async () => {
    list.mockRejectedValueOnce(new StockReviewMonthNotEndedError());

    const response = await get(APRIL, ['IT_ADMIN']).expect(422);

    expect(bodyOf(response).error.code).toBe('VALIDATION_ERROR');
  });

  it('passes the page to the service and answers its items', async () => {
    const payload = { items: [], pagination: { page: 1, pageSize: 20, totalItems: 0, totalPages: 0 } };
    list.mockResolvedValueOnce(payload);

    const response = await get(APRIL).expect(200);

    expect(bodyOf(response).data).toEqual(payload);
    expect(list).toHaveBeenLastCalledWith({ ...APRIL, page: 1, pageSize: 20 });
  });
});
