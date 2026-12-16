import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { bodyOf } from '../../support/api-body';
import { bearer, createHttpContractApp, principal } from '../../support/http-contract-app';

const PATH = '/api/v1/budget-adjustment-requests';
const ID = '3f0c7d54-9e1b-4f6a-8d2c-5b7a1e9c0d11';
const COST_CENTER = '5b7a1e9c-0d11-4f6a-8d2c-3f0c7d549e1b';
const OTHER = '7d549e1b-0d11-4f6a-8d2c-5b7a1e9c3f0c';
const FORM_ID = '8a549e1b-0d11-4f6a-8d2c-5b7a1e9c3f0d';

/**
 * The routes of the requests of a head for a transfer (budget-review-v2 R2): who may call them, and what the body, the query and the id must carry, judged before anything is
 * read (e2e, no database). The rules are proved by `budget-adjustment-request.integration-spec.ts`.
 */
describe('the routes of the requests for a transfer (e2e, no database)', () => {
  let app: INestApplication<App>;
  const as = (roles: string[]) => bearer(principal(roles));
  const create = (body: object, roles: string[] = ['MANAGER']) =>
    request(app.getHttpServer()).post(PATH).set('Authorization', as(roles)).send(body);
  const list = (query: object, roles: string[]) =>
    request(app.getHttpServer()).get(PATH).query(query).set('Authorization', as(roles));
  const decline = (id: string, body: object, roles: string[] = ['FINANCE']) =>
    request(app.getHttpServer()).post(`${PATH}/${id}/decline`).set('Authorization', as(roles)).send(body);
  const give = {
    year: 2026,
    costCenterId: COST_CENTER,
    direction: 'GIVE',
    counterpartCostCenterId: OTHER,
    amount: { amount: '8000000' },
    reason: 'Còn dư từ gói công cụ',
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
      expect(bodyOf(await create(give, roles).expect(403)).error.code).toBe('AUTHORIZATION.FORBIDDEN');
    }
    for (const roles of [['EMPLOYEE'], ['IT_ADMIN'], ['MANAGER'], ['SPENDING_APPROVER'], ['SUPER_ADMIN']]) {
      expect(bodyOf(await decline(ID, { reason: 'x' }, roles).expect(403)).error.code).toBe('AUTHORIZATION.FORBIDDEN');
    }
    for (const roles of [['EMPLOYEE'], ['IT_ADMIN'], ['SPENDING_APPROVER'], ['SUPER_ADMIN']]) {
      expect(bodyOf(await list({}, roles).expect(403)).error.code).toBe('AUTHORIZATION.FORBIDDEN');
    }
  });

  it('refuses a body that is not a request: a direction it does not know, a GIVE with no other Cost Center, an ASK that names one, no reason, an unknown field', async () => {
    const { counterpartCostCenterId, ...noCounterpart } = give;
    for (const body of [
      { ...give, direction: 'SUPPLEMENT' },
      noCounterpart,
      { ...give, counterpartCostCenterId: COST_CENTER },
      { ...give, direction: 'ASK' },
      { ...give, reason: '   ' },
      { ...give, toCostCenterId: counterpartCostCenterId },
      { ...give, costCenterId: 'mine' },
    ]) {
      expect(bodyOf(await create(body).expect(422)).error.code).toBe('VALIDATION_ERROR');
    }
    expect(bodyOf(await decline(ID, {}).expect(422)).error.code).toBe('VALIDATION_ERROR');
    expect(bodyOf(await decline('one', { reason: 'x' }).expect(422)).error.code).toBe('VALIDATION_ERROR');
    expect(bodyOf(await list({ state: 'PENDING' }, ['FINANCE']).expect(422)).error.code).toBe('VALIDATION_ERROR');
    expect(bodyOf(await list({ direction: 'BOTH' }, ['FINANCE']).expect(422)).error.code).toBe('VALIDATION_ERROR');
  });

  it('C-23 & C-24 (SPEC §4.6): refuses ASK without attachmentIds (path attachmentIds) and GIVE with attachmentIds', async () => {
    const { counterpartCostCenterId: _unused, ...askBase } = give;
    void _unused;
    const missingAskFiles = await create({ ...askBase, direction: 'ASK' }).expect(422);
    const missingBody = bodyOf(missingAskFiles);
    expect(missingBody.error.code).toBe('VALIDATION_ERROR');
    expect((missingBody.error.details as { issues: { path: string }[] }).issues).toEqual(
      expect.arrayContaining([expect.objectContaining({ path: 'attachmentIds' })]),
    );

    const giveWithFiles = await create({ ...give, attachmentIds: [FORM_ID] }).expect(422);
    expect(bodyOf(giveWithFiles).error.code).toBe('VALIDATION_ERROR');

    const declarePath = `${PATH}/attachments`;
    for (const roles of [['EMPLOYEE'], ['IT_ADMIN'], ['FINANCE'], ['SPENDING_APPROVER'], ['SUPER_ADMIN']]) {
      expect(
        bodyOf(
          await request(app.getHttpServer())
            .post(declarePath)
            .set('Authorization', as(roles))
            .send({
              fileName: 'BM-10.xlsx',
              contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
              sizeBytes: 1024,
            })
            .expect(403),
        ).error.code,
      ).toBe('AUTHORIZATION.FORBIDDEN');
    }
  });
});
