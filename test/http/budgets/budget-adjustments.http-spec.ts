import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { bodyOf } from '../../support/api-body';
import { bearer, createHttpContractApp, principal } from '../../support/http-contract-app';

const PATH = '/api/v1/budget-adjustments';
const ID = '3f0c7d54-9e1b-4f6a-8d2c-5b7a1e9c0d11';
const COST_CENTER = '5b7a1e9c-0d11-4f6a-8d2c-3f0c7d549e1b';
const OTHER = '7d549e1b-0d11-4f6a-8d2c-5b7a1e9c3f0c';
const CODE = { challengeId: ID, code: '123456', statementVersion: 'BT-EXEC-1', statementAccepted: true };

/**
 * The routes of the adjustment of the budget in the year (`AD-1`, budget-review-v2): who may call them, and what the body, the query and the id must carry, judged before
 * anything is read (e2e, no database). The figures, the floor, the code and the effective budget are proved by the integration suites of the adjustments.
 */
describe('the routes of the adjustments of the budget (e2e, no database)', () => {
  let app: INestApplication<App>;
  const as = (roles: string[]) => bearer(principal(roles));
  const create = (body: object, roles: string[] = ['FINANCE']) =>
    request(app.getHttpServer()).post(PATH).set('Authorization', as(roles)).send(body);
  const sendCode = (body: object, roles: string[] = ['FINANCE']) =>
    request(app.getHttpServer()).post(`${PATH}/confirmation-challenges`).set('Authorization', as(roles)).send(body);
  const list = (query: object, roles: string[] = ['FINANCE']) =>
    request(app.getHttpServer()).get(PATH).query(query).set('Authorization', as(roles));
  const decide = (id: string, body: object, roles: string[] = ['SPENDING_APPROVER']) =>
    request(app.getHttpServer()).post(`${PATH}/${id}/decision`).set('Authorization', as(roles)).send(body);
  const content = {
    year: 2026,
    kind: 'TRANSFER',
    fromCostCenterId: COST_CENTER,
    toCostCenterId: OTHER,
    amount: { amount: '20000000' },
    reason: 'Dự án mới',
  };
  const transfer = { ...content, ...CODE };

  beforeAll(async () => {
    app = await createHttpContractApp();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('needs a token', async () => {
    expect(bodyOf(await request(app.getHttpServer()).get(PATH).expect(401)).error.code).toBe('AUTHENTICATION_REQUIRED');
  });

  it('lets only Finance make a transfer or ask for its code', async () => {
    for (const roles of [['EMPLOYEE'], ['IT_ADMIN'], ['SPENDING_APPROVER'], ['MANAGER'], ['SUPER_ADMIN']]) {
      expect(bodyOf(await create(transfer, roles).expect(403)).error.code).toBe('AUTHORIZATION.FORBIDDEN');
      expect(bodyOf(await sendCode(content, roles).expect(403)).error.code).toBe('AUTHORIZATION.FORBIDDEN');
    }
  });

  it('lets only the spending approver reach the retired decision', async () => {
    for (const roles of [['EMPLOYEE'], ['IT_ADMIN'], ['FINANCE'], ['MANAGER'], ['SUPER_ADMIN']]) {
      expect(bodyOf(await decide(ID, { decision: 'APPROVE' }, roles).expect(403)).error.code).toBe(
        'AUTHORIZATION.FORBIDDEN',
      );
    }
  });

  it('makes only transfers: a supplement, a return and a reduction of the ceiling are 422 BUDGET_ADJUSTMENT.KIND_RETIRED, before anything is read, to make and to send a code (AC-7)', async () => {
    for (const kind of ['SUPPLEMENT', 'RETURN', 'CEILING_REDUCTION']) {
      for (const response of [await create({ ...transfer, kind }), await sendCode({ ...content, kind })]) {
        expect(response.status).toBe(422);
        expect(bodyOf(response).error).toMatchObject({ code: 'BUDGET_ADJUSTMENT.KIND_RETIRED', details: { kind } });
      }
    }
  });

  it('refuses every decision of the spending approver as 409 BUDGET_ADJUSTMENT.DECISION_RETIRED (AC-7)', async () => {
    for (const body of [{ decision: 'APPROVE' }, { decision: 'REJECT' }, { decision: 'REJECT', reason: 'x' }]) {
      expect(bodyOf(await decide(ID, body).expect(409)).error.code).toBe('BUDGET_ADJUSTMENT.DECISION_RETIRED');
    }
  });

  it('lets Finance, the spending approver and the manager of a department read the adjustments, and nobody else', async () => {
    for (const roles of [['EMPLOYEE'], ['IT_ADMIN'], ['SUPER_ADMIN']]) {
      expect(bodyOf(await list({}, roles).expect(403)).error.code).toBe('AUTHORIZATION.FORBIDDEN');
    }
  });

  it('refuses a transfer with no kind, no amount, no reason, a kind it does not know, an amount that is not a string, a code field missing or wrong and a key it does not know, before reading anything', async () => {
    const { kind, ...noKind } = transfer;
    const { amount, ...noAmount } = transfer;
    const { reason, ...noReason } = transfer;
    const { code, ...noCode } = transfer;
    const { challengeId, ...noChallenge } = transfer;
    expect([kind, amount, reason, code, challengeId]).toHaveLength(5);
    for (const body of [
      noKind,
      noAmount,
      noReason,
      noCode,
      noChallenge,
      content,
      { ...transfer, code: '12345' },
      { ...transfer, kind: 'GIFT' },
      { ...transfer, amount: '20000000' },
      { ...transfer, amount: { amount: '1', currency: 'VND' } },
      { ...transfer, reason: '   ' },
      { ...transfer, year: 1999 },
      { ...transfer, toCostCenterId: 'not-an-id' },
      { ...transfer, adjustmentRequestId: 'one' },
      { ...transfer, transferReason: 'BECAUSE' },
      { ...transfer, unknown: 'x' },
    ]) {
      expect(bodyOf(await create(body).expect(422)).error.code).toBe('VALIDATION_ERROR');
    }
    // The body that asks for a code carries no code.
    expect(bodyOf(await sendCode(transfer).expect(422)).error.code).toBe('VALIDATION_ERROR');
    expect(bodyOf(await sendCode({ ...content, reason: '   ' }).expect(422)).error.code).toBe('VALIDATION_ERROR');
  });

  it('refuses a page too large, a year out of range, a state it does not know, an id that is not one and a key it does not know', async () => {
    for (const response of [
      await list({ pageSize: 101 }).expect(422),
      await list({ year: 1999 }).expect(422),
      await list({ state: 'DONE' }).expect(422),
      await list({ costCenterId: 'x' }).expect(422),
      await list({ unknown: 'x' }).expect(422),
      await decide('not-an-id', { decision: 'APPROVE' }).expect(422),
      await decide(ID, { decision: 'MAYBE' }).expect(422),
      await decide(ID, { decision: 'APPROVE', unknown: 'x' }).expect(422),
      await decide(ID, { decision: 'REJECT', reason: '  ' }).expect(422),
    ]) {
      expect(bodyOf(response).error.code).toBe('VALIDATION_ERROR');
    }
  });
});
