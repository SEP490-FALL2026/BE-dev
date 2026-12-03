import { type INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { InvoiceReadingError } from '../../../src/modules/ai-assist/invoice-reading/invoice-reading.errors';
import { InvoiceReadingService } from '../../../src/modules/ai-assist/invoice-reading/invoice-reading.service';
import { mapInvoice } from '../../../src/modules/ai-assist/invoice-reading/invoice-span.policy';
import { buildInvoicePrefill } from '../../../src/modules/ai-assist/invoice-reading/prefill/invoice-prefill.policy';
import type { InvoiceParsedV2 } from '../../../src/modules/ai-assist/ai-service/ai-contract-v2.types';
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

describe('invoice reading HTTP span guards', () => {
  let app: INestApplication<App>;
  const parsed: InvoiceParsedV2 = {
    sourceText: 'INV-GUARD 2026-12-01 VND\nVisio Plan 2 1 100000\nSubtotal 100000 Total 100000',
    textTruncated: false,
    pageCount: 1,
    header: {
      vendorInvoiceNumber: { text: 'INV-GUARD' },
      issuedOn: { text: '2026-12-01' },
      sellerName: null,
      currency: { text: 'VND' },
      subtotal: { text: '100000' },
      taxTotal: null,
      total: { text: '100000' },
      taxLines: [],
    },
    lines: [
      {
        description: { text: 'Visio Plan' },
        quantity: { text: '1' },
        unitPrice: { text: '100000' },
        amount: { text: '100000' },
        period: null,
      },
    ],
  };

  beforeAll(async () => {
    type Dependencies = ConstructorParameters<typeof InvoiceReadingService>;
    const service = new InvoiceReadingService(
      {} as Dependencies[0],
      {} as Dependencies[1],
      {} as Dependencies[2],
      {
        findOwned: () =>
          Promise.resolve({
            id: documentId,
            documentId,
            organizationId: 'org',
            status: 'COMPLETED',
            providerMode: 'MODEL',
            errorCode: null,
            kind: 'REQUEST',
            fields: { ...mapInvoice(parsed, 'vi', '2026-12-15'), textSource: 'PDF_TEXT' },
          }),
      } as unknown as Dependencies[3],
      {} as Dependencies[4],
      {} as Dependencies[5],
      {
        compute: (_organizationId, result, textSource, target) =>
          Promise.resolve(buildInvoicePrefill({ result, textSource, target, cardFeeBp: 0 })),
      } as Dependencies[6],
    );
    app = await createHttpContractApp({ overrides: [{ token: InvoiceReadingService, useValue: service }] });
  });
  afterAll(async () => app?.close());

  it('returns CHECK prefill and no false VERIFIED for a simulated AI answer with R1 and R2 errors', async () => {
    const response = await request(app.getHttpServer())
      .get(endpoint + '/' + documentId)
      .set('Authorization', auth(['IT_ADMIN']))
      .expect(200);
    expect(response.body).toMatchObject({
      data: {
        reading: {
          result: {
            lines: [
              {
                description: { value: 'Visio Plan', status: 'NEEDS_CHECK', reason: 'AMBIGUOUS' },
                unitPrice: { value: '100000', status: 'NEEDS_CHECK', reason: 'AMBIGUOUS' },
                amount: { value: '100000', status: 'VERIFIED' },
              },
            ],
          },
          prefill: { cells: { unitPriceOriginal: { review: 'CHECK' } }, lines: [{ review: 'CHECK' }] },
        },
      },
    });
  });
});
