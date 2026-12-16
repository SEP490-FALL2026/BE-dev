import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { bodyOf } from '../../support/api-body';
import { bearer, createHttpContractApp, principal } from '../../support/http-contract-app';

describe('BM-12 submission body', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createHttpContractApp();
  });

  afterAll(async () => app?.close());

  it('C-15 reports the missing formAttachmentId as a validation issue before reading the version', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/budget-versions/3f0c7d54-9e1b-4f6a-8d2c-5b7a1e9c0d11/submission')
      .set('Authorization', bearer(principal(['FINANCE'])))
      .send({})
      .expect(422);
    expect(bodyOf(response).error).toMatchObject({
      code: 'VALIDATION_ERROR',
      details: { issues: [expect.objectContaining({ path: 'formAttachmentId' })] },
    });
  });
});
