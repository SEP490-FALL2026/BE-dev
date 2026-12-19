import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { RoleRightQueryService } from '../../../src/modules/licensing/role-right/role-right-query.service';
import { bodyOf } from '../../support/api-body';
import { bearer, createHttpContractApp, principal } from '../../support/http-contract-app';

const PATH = '/api/v1/role-rights';
const body = {
  beneficiaryEmployeeId: randomUUID(),
  source: { kind: 'SUBSCRIPTION_LINE', subscriptionLineId: randomUUID() },
  accountIdentifier: 'approver@example.test',
  evidenceDocumentIds: [randomUUID()],
};

describe('role-right HTTP contract', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createHttpContractApp({
      overrides: [
        {
          token: RoleRightQueryService,
          useValue: {
            list: () => ({ items: [], pagination: { page: 1, pageSize: 20, totalItems: 0, totalPages: 0 } }),
          },
        },
      ],
    });
  });

  afterAll(async () => {
    await app?.close();
  });

  it('requires a token to grant and list', async () => {
    await request(app.getHttpServer()).post(PATH).send(body).expect(401);
    await request(app.getHttpServer()).get(PATH).expect(401);
  });

  it.each(['SUPER_ADMIN', 'EMPLOYEE', 'SPENDING_APPROVER'])('refuses a grant by %s', async (role) => {
    const response = await request(app.getHttpServer())
      .post(PATH)
      .set('Authorization', bearer(principal([role])))
      .send(body)
      .expect(403);
    expect(bodyOf(response).error.code).toBe('AUTHORIZATION.FORBIDDEN');
  });

  it.each(['IT_ADMIN', 'SUPER_ADMIN'])('lists for %s', async (role) => {
    const response = await request(app.getHttpServer())
      .get(PATH)
      .set('Authorization', bearer(principal([role])))
      .expect(200);
    expect(bodyOf(response)).toMatchObject({ success: true, message: 'ROLE_RIGHT.LISTED' });
  });

  it('refuses to list for other roles', async () => {
    await request(app.getHttpServer())
      .get(PATH)
      .set('Authorization', bearer(principal(['SPENDING_APPROVER'])))
      .expect(403);
  });

  it('refuses a whitespace-only account identifier at the validation pipe', async () => {
    const response = await request(app.getHttpServer())
      .post(PATH)
      .set('Authorization', bearer(principal(['IT_ADMIN'])))
      .send({ ...body, accountIdentifier: '   ' })
      .expect(422);
    expect(bodyOf(response).error).toMatchObject({
      code: 'VALIDATION_ERROR',
      details: { issues: [expect.objectContaining({ code: 'custom', path: 'accountIdentifier' })] },
    });
  });

  it.each([
    { ...body, source: { ...body.source, licenseLotId: randomUUID() } },
    { ...body, source: undefined },
    { ...body, expectedEndDate: '2026-02-30' },
    { ...body, evidenceDocumentIds: [] },
    { ...body, evidenceDocumentIds: Array.from({ length: 4 }, () => randomUUID()) },
  ])('validates the grant body before opening a transaction', async (input) => {
    const response = await request(app.getHttpServer())
      .post(PATH)
      .set('Authorization', bearer(principal(['IT_ADMIN'])))
      .send(input)
      .expect(422);
    expect(bodyOf(response).error.code).toBe('VALIDATION_ERROR');
  });
});
