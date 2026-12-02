import { type INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { InvoiceReadingError } from '../../../src/modules/ai-assist/invoice-reading/invoice-reading.errors';
import { InvoiceReadingService } from '../../../src/modules/ai-assist/invoice-reading/invoice-reading.service';
import { bearer, createHttpContractApp, principal } from '../../support/http-contract-app';

const endpoint = '/api/v1/purchase-invoice-readings';
const documentId = '3f0c7d54-9e1b-4f6a-8d2c-5b7a1e9c0d11';
const auth = (roles: string[]) => bearer(principal(roles));

describe('invoice reading HTTP authorization and input validation', () => {
  let app: INestApplication<App>;
  const create = jest.fn();
  beforeAll(async () => {
    app = await createHttpContractApp({ overrides: [{ token: InvoiceReadingService, useValue: { create } }] });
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

  it('sets Retry-After on invoice quota errors and preserves the standard headers', async () => {
    create.mockRejectedValueOnce(new InvoiceReadingError('RATE_LIMITED', 2));
    const response = await request(app.getHttpServer())
      .post(endpoint)
      .set('Authorization', auth(['IT_ADMIN']))
      .set('Accept-Language', 'en')
      .send({ documentId, kind: 'REQUEST' })
      .expect(429);
    expect(response.body).toMatchObject({ error: { code: 'AI.RATE_LIMITED' } });
    expect(response.headers['retry-after']).toBe('2');
    expect(response.headers['content-language']).toBe('en');
    expect(response.headers.vary).toContain('Accept-Language');
    expect(response.headers['x-request-id']).toEqual(expect.any(String));

    create.mockRejectedValueOnce(new InvoiceReadingError('DOCUMENT_NOT_FOUND'));
    const missing = await request(app.getHttpServer())
      .post(endpoint)
      .set('Authorization', auth(['IT_ADMIN']))
      .send({ documentId, kind: 'REQUEST' })
      .expect(404);
    expect(missing.headers['retry-after']).toBeUndefined();
    expect(missing.body).toMatchObject({
      error: { code: 'INVOICE_READING.DOCUMENT_NOT_FOUND', message: 'Không tìm thấy tệp hóa đơn đã tải lên.' },
    });
  });
});
