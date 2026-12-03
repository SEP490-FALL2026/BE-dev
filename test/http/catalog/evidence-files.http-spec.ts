import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { bodyOf } from '../../support/api-body';
import { bearer, createHttpContractApp, principal } from '../../support/http-contract-app';

const fileId = 'ec6a745d-6a8b-4273-81b1-d4254c3fb61f';
const base = '/api/v1/evidence-files';
const owner = { ownerKind: 'MANAGED_DEVICE', ownerId: fileId };

describe('owner evidence file routes', () => {
  let app: INestApplication<App>;
  beforeAll(async () => {
    app = await createHttpContractApp({});
  });
  afterAll(() => app?.close());

  it.each(['EMPLOYEE', 'MANAGER', 'FINANCE'])('refuses %s before looking up an owner', async (role) => {
    for (const [method, path] of [
      ['get', base],
      ['post', base + '/' + fileId + '/links'],
    ] as const) {
      const result = await request(app.getHttpServer())
        [method](path)
        .query(owner)
        .set('Authorization', bearer(principal([role])))
        .expect(403);
      expect(bodyOf(result).error.code).toBe('AUTHORIZATION.FORBIDDEN');
    }
  });

  it.each([{ ownerKind: 'UNKNOWN' }, { pageSize: 101 }, { ownerId: 'abc' }])('validates %j', async (query) => {
    const result = await request(app.getHttpServer())
      .get(base)
      .query({ ...owner, ...query })
      .set('Authorization', bearer(principal(['IT_ADMIN'])))
      .expect(422);
    expect(bodyOf(result).error.code).toBe('VALIDATION_ERROR');
  });
});
