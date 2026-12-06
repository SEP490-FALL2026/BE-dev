import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { InvoiceTaskQueryService } from '../../../src/modules/requests/invoice-task-read/invoice-task-query.service';
import { bodyOf } from '../../support/api-body';
import { bearer, createHttpContractApp, principal } from '../../support/http-contract-app';

const URL = '/api/v1/invoice-tasks';
const ID = '3f0c7d54-9e1b-4f6a-8d2c-5b7a1e9c0d11';

/**
 * HTTP contract for periodic invoice submission tasks (L1b, F-1, F-14, SPEC S1.5/S1.7):
 * boots real AppModule DI graph (proving InvoiceTaskQueryService + InvoiceTaskReconcileService wiring),
 * checks auth/roles and query/param validation (pageSize=101 -> 422 VALIDATION_ERROR).
 */
describe('invoice tasks HTTP contract (e2e, no database)', () => {
  let app: INestApplication<App>;
  const list = jest.fn().mockResolvedValue({
    items: [],
    pagination: { page: 1, pageSize: 20, totalItems: 0, totalPages: 1 },
  });
  const as = (roles: string[]) => bearer(principal(roles));

  beforeAll(async () => {
    app = await createHttpContractApp({
      overrides: [{ token: InvoiceTaskQueryService, useValue: { list, get: jest.fn() } }],
    });
  });

  afterAll(async () => {
    await app?.close();
  });

  it('requires authentication on list and detail routes', async () => {
    for (const response of [
      await request(app.getHttpServer()).get(URL).expect(401),
      await request(app.getHttpServer()).get(`${URL}/${ID}`).expect(401),
    ]) {
      expect(bodyOf(response).error.code).toBe('AUTHENTICATION_REQUIRED');
    }
  });

  it('forbids roles other than IT_ADMIN, FINANCE, and SUPER_ADMIN', async () => {
    for (const roles of [['EMPLOYEE'], ['MANAGER'], ['SPENDING_APPROVER']]) {
      for (const path of ['', `/${ID}`]) {
        const refused = await request(app.getHttpServer())
          .get(`${URL}${path}`)
          .set('Authorization', as(roles))
          .expect(403);
        expect(bodyOf(refused).error.code).toBe('AUTHORIZATION.FORBIDDEN');
      }
    }
  });

  it('rejects pageSize=101 and invalid UUID with 422 VALIDATION_ERROR (F-14, SPEC S1.7)', async () => {
    const oversized = await request(app.getHttpServer())
      .get(URL)
      .query({ pageSize: 101 })
      .set('Authorization', as(['FINANCE']))
      .expect(422);
    expect(bodyOf(oversized).error.code).toBe('VALIDATION_ERROR');

    const badId = await request(app.getHttpServer())
      .get(`${URL}/not-a-uuid`)
      .set('Authorization', as(['FINANCE']))
      .expect(422);
    expect(bodyOf(badId).error.code).toBe('VALIDATION_ERROR');
  });

  it('accepts overdue=true query filter for IT_ADMIN, FINANCE, and SUPER_ADMIN', async () => {
    for (const roles of [['IT_ADMIN'], ['FINANCE'], ['SUPER_ADMIN']]) {
      await request(app.getHttpServer())
        .get(URL)
        .query({ overdue: 'true' })
        .set('Authorization', as(roles))
        .expect(200);
    }
    expect(list).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ overdue: true }));
  });
});
