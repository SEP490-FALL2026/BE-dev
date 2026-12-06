import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { bearer, createHttpContractApp, principal } from '../../support/http-contract-app';

const base = '/api/v1/ai/access-request-summaries';
const invocationId = '3f0c7d54-9e1b-4f6a-8d2c-5b7a1e9c0d11';

describe('retired approval queue summary endpoints', () => {
  let app: INestApplication<App>;
  beforeAll(async () => {
    app = await createHttpContractApp();
  });
  afterAll(async () => app?.close());

  it('returns 404 on all three removed paths to an authenticated caller', async () => {
    const auth = bearer(principal(['IT_ADMIN']));
    const http = request(app.getHttpServer());
    await http
      .get(base + '/source')
      .set('Authorization', auth)
      .expect(404);
    await http.post(base).set('Authorization', auth).send({ queueRevision: 'retired' }).expect(404);
    await http
      .get(base + '/' + invocationId)
      .set('Authorization', auth)
      .expect(404);
  });
});
