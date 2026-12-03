import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { bodyOf } from '../../support/api-body';
import { bearer, createHttpContractApp, principal } from '../../support/http-contract-app';

const PATH = '/api/v1/budget-adjustment-requests';
const ID = '3f0c7d54-9e1b-4f6a-8d2c-5b7a1e9c0d11';
const COST_CENTER = '5b7a1e9c-0d11-4f6a-8d2c-3f0c7d549e1b';

/**
 * The routes of the requests of a head for an adjustment (budget-lite H3): who may call them, and what the body, the query and the id must carry, judged before anything is read
 * (e2e, no database). The rules are proved by `budget-adjustment-request.integration-spec.ts`.
 */
describe('the routes of the requests for an adjustment (e2e, no database)', () => {
  let app: INestApplication<App>;
  const as = (roles: string[]) => bearer(principal(roles));
  const create = (body: object, roles: string[] = ['MANAGER']) =>
    request(app.getHttpServer()).post(PATH).set('Authorization', as(roles)).send(body);
  const list = (query: object, roles: string[]) =>
    request(app.getHttpServer()).get(PATH).query(query).set('Authorization', as(roles));
  const decline = (id: string, body: object, roles: string[] = ['FINANCE']) =>
    request(app.getHttpServer()).post(`${PATH}/${id}/decline`).set('Authorization', as(roles)).send(body);
  const ask = {
    year: 2026,
    costCenterId: COST_CENTER,
    kind: 'SUPPLEMENT',
    amount: { amount: '18000000' },
    reason: 'Gia hạn giữa năm',
  };

  beforeAll(async () => {
    app = await createHttpContractApp();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('needs a token', async () => {
    expect(bodyOf(await request(app.getHttpServer()).get(PATH).expect(401)).error.code).toBe('AUTHENTICATION_REQUIRED');
  });

  it('lets only a manager send a request, only Finance decline one, and only the two read them', async () => {
    for (const roles of [['EMPLOYEE'], ['IT_ADMIN'], ['FINANCE'], ['SPENDING_APPROVER'], ['SUPER_ADMIN']]) {
      expect(bodyOf(await create(ask, roles).expect(403)).error.code).toBe('AUTHORIZATION.FORBIDDEN');
    }
    for (const roles of [['EMPLOYEE'], ['IT_ADMIN'], ['MANAGER'], ['SPENDING_APPROVER'], ['SUPER_ADMIN']]) {
      expect(bodyOf(await decline(ID, { reason: 'x' }, roles).expect(403)).error.code).toBe('AUTHORIZATION.FORBIDDEN');
    }
    for (const roles of [['EMPLOYEE'], ['IT_ADMIN'], ['SPENDING_APPROVER'], ['SUPER_ADMIN']]) {
      expect(bodyOf(await list({}, roles).expect(403)).error.code).toBe('AUTHORIZATION.FORBIDDEN');
    }
  });

  it('refuses a body that is not a request: a transfer, no reason, an unknown field, an id that is not one', async () => {
    for (const body of [
      { ...ask, kind: 'TRANSFER' },
      { ...ask, reason: '   ' },
      { ...ask, toCostCenterId: COST_CENTER },
      { ...ask, costCenterId: 'mine' },
    ]) {
      expect(bodyOf(await create(body).expect(422)).error.code).toBe('VALIDATION_ERROR');
    }
    expect(bodyOf(await decline(ID, {}).expect(422)).error.code).toBe('VALIDATION_ERROR');
    expect(bodyOf(await decline('one', { reason: 'x' }).expect(422)).error.code).toBe('VALIDATION_ERROR');
    expect(bodyOf(await list({ state: 'PENDING' }, ['FINANCE']).expect(422)).error.code).toBe('VALIDATION_ERROR');
  });

  it('takes the request of a head on an adjustment only as an id', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/budget-adjustments')
      .set('Authorization', as(['FINANCE']))
      .send({
        year: 2026,
        kind: 'SUPPLEMENT',
        toCostCenterId: COST_CENTER,
        amount: { amount: '1' },
        reason: 'x',
        adjustmentRequestId: 'one',
      })
      .expect(422);

    expect(bodyOf(response).error.code).toBe('VALIDATION_ERROR');
  });
});
