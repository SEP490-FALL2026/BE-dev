import { type INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { bearer, createHttpContractApp, principal } from '../../support/http-contract-app';

const endpoint = '/api/v1/purchase-invoice-readings';
const documentId = '3f0c7d54-9e1b-4f6a-8d2c-5b7a1e9c0d11';
const auth = (roles: string[]) => bearer(principal(roles));

describe('invoice reading HTTP authorization and input validation', () => {
  let app: INestApplication<App>;
  beforeAll(async () => {
    app = await createHttpContractApp();
  });
  afterAll(async () => app?.close());

  it('requires IT_ADMIN for both operations', async () => {
    const http = request(app.getHttpServer());
    await http.post(endpoint).send({ documentId, kind: 'REQUEST' }).expect(401);
    await http.get(endpoint + '/' + documentId).expect(401);
    await http
      .post(endpoint)
      .set('Authorization', auth(['FINANCE']))
      .send({ documentId, kind: 'REQUEST' })
      .expect(403);
    await http
      .get(endpoint + '/' + documentId)
      .set('Authorization', auth(['FINANCE']))
      .expect(403);
  });

  it('rejects unknown kinds and bad identifiers', async () => {
    const http = request(app.getHttpServer());
    await http
      .post(endpoint)
      .set('Authorization', auth(['IT_ADMIN']))
      .send({ documentId, kind: 'OTHER' })
      .expect(422);
    await http
      .get(endpoint + '/abc')
      .set('Authorization', auth(['IT_ADMIN']))
      .expect(422);
  });
});
