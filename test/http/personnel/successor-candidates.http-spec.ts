import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { bodyOf } from '../../support/api-body';
import { bearer, createHttpContractApp, principal } from '../../support/http-contract-app';

const ID = '3f0c7d54-9e1b-4f6a-8d2c-5b7a1e9c0d11';
const PATH = `/api/v1/departments/${ID}/successor-candidates`;

describe('GET /departments/{id}/successor-candidates', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createHttpContractApp();
  });

  afterAll(async () => app?.close());

  // B-16b
  it('refuses an IT Admin with the standard role error', async () => {
    const response = await request(app.getHttpServer())
      .get(PATH)
      .query({ leavingEmployeeId: ID, on: '2026-12-18' })
      .set('Authorization', bearer(principal(['IT_ADMIN'])))
      .expect(403);
    expect(bodyOf(response).error.code).toBe('AUTHORIZATION.FORBIDDEN');
  });

  it('requires the date even for a Super Admin', async () => {
    const response = await request(app.getHttpServer())
      .get(PATH)
      .query({ leavingEmployeeId: ID })
      .set('Authorization', bearer(principal(['SUPER_ADMIN'])))
      .expect(422);
    expect(bodyOf(response).error.code).toBe('VALIDATION_ERROR');
  });
});
