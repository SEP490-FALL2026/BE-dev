import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { bodyOf } from '../../support/api-body';
import { bearer, createHttpContractApp, principal } from '../../support/http-contract-app';

const PATH = '/api/v1/budget-review-periods';
const ID = '3f0c7d54-9e1b-4f6a-8d2c-5b7a1e9c0d11';

/**
 * The routes of the close of a month (`RV-1`): who may call them, and what the body, the query and the id must carry, judged before anything is read (e2e, no
 * database). The figures, that a month is closed once (409), and that a manager reads only the Cost Center of their own department are proved by
 * `budget-review.integration-spec.ts`.
 */
describe('the routes of the close of a month (e2e, no database)', () => {
  let app: INestApplication<App>;
  const as = (roles: string[]) => bearer(principal(roles));
  const close = (body: object, roles: string[] = ['FINANCE']) =>
    request(app.getHttpServer()).post(PATH).set('Authorization', as(roles)).send(body);
  const list = (query: object, roles: string[] = ['FINANCE']) =>
    request(app.getHttpServer()).get(PATH).query(query).set('Authorization', as(roles));
  const sign = (id: string, body: object = {}, roles: string[] = ['FINANCE']) =>
    request(app.getHttpServer()).post(`${PATH}/${id}/signature`).set('Authorization', as(roles)).send(body);
  const one = (id: string, query: object = {}, roles: string[] = ['FINANCE']) =>
    request(app.getHttpServer()).get(`${PATH}/${id}`).query(query).set('Authorization', as(roles));

  beforeAll(async () => {
    app = await createHttpContractApp();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('needs a token', async () => {
    const response = await request(app.getHttpServer()).get(PATH).expect(401);

    expect(bodyOf(response).error.code).toBe('AUTHENTICATION_REQUIRED');
  });

  it('lets only Finance close a month', async () => {
    for (const roles of [['EMPLOYEE'], ['IT_ADMIN'], ['SPENDING_APPROVER'], ['MANAGER'], ['SUPER_ADMIN']]) {
      const response = await close({ year: 2026, month: 10 }, roles).expect(403);

      expect(bodyOf(response).error.code).toBe('AUTHORIZATION.FORBIDDEN');
    }
  });

  it('refuses to close a month that closes no quarter, before anything is read and before whether it has ended (budget-review-v2 AC-3)', async () => {
    // 2099: no month has ended, and the answer is still that the month closes no quarter, not that it has not ended.
    for (const month of [1, 2, 4, 5, 7, 8, 10, 11, 12]) {
      const response = await close({ year: 2099, month }).expect(422);

      expect(bodyOf(response).error).toMatchObject({
        code: 'BUDGET_REVIEW.NOT_A_QUARTER_MONTH',
        details: { month, quarterMonths: [3, 6, 9] },
      });
    }
  });

  it('lets Finance, the spending approver and the manager of a department read the periods, and nobody else', async () => {
    for (const roles of [['EMPLOYEE'], ['IT_ADMIN'], ['SUPER_ADMIN']]) {
      expect(bodyOf(await list({}, roles).expect(403)).error.code).toBe('AUTHORIZATION.FORBIDDEN');
      expect(bodyOf(await one(ID, {}, roles).expect(403)).error.code).toBe('AUTHORIZATION.FORBIDDEN');
    }
  });

  it('refuses a body with no month, a month that is not one, a year out of range, a string, and a key it does not know, before reading anything', async () => {
    for (const body of [
      {},
      { year: 2026 },
      { month: 10 },
      { year: 2026, month: 13 },
      { year: 2026, month: 0 },
      { year: 1999, month: 10 },
      { year: '2026', month: 10 },
      { year: 2026, month: 10.5 },
      { year: 2026, month: 10, unknown: 'x' },
    ]) {
      const response = await close(body).expect(422);

      expect(bodyOf(response).error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('refuses a page too large, a year out of range, an id that is not one and a key it does not know', async () => {
    for (const response of [
      await list({ pageSize: 101 }).expect(422),
      await list({ year: 1999 }).expect(422),
      await list({ unknown: 'x' }).expect(422),
      await one('not-an-id').expect(422),
      await one(ID, { pageSize: 101 }).expect(422),
      await one(ID, { page: 0 }).expect(422),
    ]) {
      expect(bodyOf(response).error.code).toBe('VALIDATION_ERROR');
    }
  });

  /** The four fields of a confirmation, well formed: what they say is judged only once the database is read. */
  const confirmation = { challengeId: ID, code: '123456', statementVersion: 'BR-SIGN-1', statementAccepted: true };
  const askCode = (id: string, roles: string[] = ['FINANCE']) =>
    request(app.getHttpServer()).post(`${PATH}/${id}/confirmation-challenges`).set('Authorization', as(roles));

  it('lets only Finance sign, and refuses an id that is not one, an empty note and a key it does not know, before reading anything', async () => {
    for (const roles of [['EMPLOYEE'], ['SPENDING_APPROVER'], ['MANAGER'], ['IT_ADMIN'], ['SUPER_ADMIN']]) {
      expect(bodyOf(await sign(ID, {}, roles).expect(403)).error.code).toBe('AUTHORIZATION.FORBIDDEN');
    }
    for (const response of [
      await sign('not-an-id', confirmation).expect(422),
      await sign(ID, { ...confirmation, note: '' }).expect(422),
      await sign(ID, { ...confirmation, note: 'x'.repeat(2001) }).expect(422),
      await sign(ID, { ...confirmation, unknown: 'x' }).expect(422),
    ]) {
      expect(bodyOf(response).error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('refuses a signature that misses a field of the confirmation or writes one badly (budget-review-v2 R4a)', async () => {
    for (const body of [
      {},
      { note: 'Reviewed' },
      { ...confirmation, challengeId: undefined },
      { ...confirmation, code: undefined },
      { ...confirmation, statementVersion: undefined },
      { ...confirmation, statementAccepted: undefined },
      { ...confirmation, challengeId: 'not-an-id' },
      { ...confirmation, code: '12345' },
      { ...confirmation, code: 'abcdef' },
      { ...confirmation, statementAccepted: 'yes' },
    ]) {
      expect(bodyOf(await sign(ID, body).expect(422)).error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('lets only Finance ask for the code of a signature, and refuses an id that is not one', async () => {
    await request(app.getHttpServer()).post(`${PATH}/${ID}/confirmation-challenges`).expect(401);
    for (const roles of [['EMPLOYEE'], ['SPENDING_APPROVER'], ['MANAGER'], ['IT_ADMIN'], ['SUPER_ADMIN']]) {
      expect(bodyOf(await askCode(ID, roles).expect(403)).error.code).toBe('AUTHORIZATION.FORBIDDEN');
    }
    expect(bodyOf(await askCode('not-an-id').expect(422)).error.code).toBe('VALIDATION_ERROR');
  });
});
