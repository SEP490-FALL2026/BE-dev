import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { bodyOf } from '../../support/api-body';
import { bearer, createHttpContractApp, principal } from '../../support/http-contract-app';

const PATH = '/api/v1/budget-review-figures';

/**
 * The route of the figures between two quarterly reviews (budget-review-v2 ST-1): who may call it and what the query must carry, judged before anything is
 * read (e2e, no database). The figures and the scope of a manager are proved by `budget-review-live.integration-spec.ts`.
 */
describe('the route of the figures and lights of a year (e2e, no database)', () => {
  let app: INestApplication<App>;
  const read = (query: object, roles: string[] = ['FINANCE']) =>
    request(app.getHttpServer())
      .get(PATH)
      .query(query)
      .set('Authorization', bearer(principal(roles)));

  beforeAll(async () => {
    app = await createHttpContractApp();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('needs a token', async () => {
    const response = await request(app.getHttpServer()).get(PATH).query({ year: 2026 }).expect(401);

    expect(bodyOf(response).error.code).toBe('AUTHENTICATION_REQUIRED');
  });

  it('lets only Finance, the spending approver and the manager of a department read it', async () => {
    for (const roles of [['EMPLOYEE'], ['IT_ADMIN'], ['SUPER_ADMIN']]) {
      expect(bodyOf(await read({ year: 2026 }, roles).expect(403)).error.code).toBe('AUTHORIZATION.FORBIDDEN');
    }
  });

  it('refuses a query with no year, a year out of range, a page that is not one and a key it does not know, before reading anything', async () => {
    for (const query of [
      {},
      { year: 1999 },
      { year: 2101 },
      { year: 'next' },
      { year: 2026, page: 0 },
      { year: 2026, pageSize: 101 },
      { year: 2026, month: 9 },
    ]) {
      expect(bodyOf(await read(query).expect(422)).error.code).toBe('VALIDATION_ERROR');
    }
  });
});
