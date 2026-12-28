import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { bodyOf } from '../../support/api-body';
import { bearer, createHttpContractApp, principal } from '../../support/http-contract-app';

const URL = '/api/v1/purchase-invoices';
const ID = '3f0c7d54-9e1b-4f6a-8d2c-5b7a1e9c0d11';
const FILE = '8a1d2c3e-4f5a-4b6c-9d7e-0f1a2b3c4d5e';

const form = (over: Record<string, unknown> = {}) => ({
  requestId: ID,
  vendorInvoiceNumber: 'INV-1',
  issuedOn: '2026-11-02',
  servicePeriodMonth: '2026-11',
  quantity: 10,
  unitPriceOriginal: { amount: '15', currency: 'USD' },
  netAmount: { amount: '3840000' },
  paymentSource: 'COMPANY_CARD',
  ...over,
});
const submission = (over: Record<string, unknown> = {}) => ({ ...form(), documentIds: [FILE], ...over });
const subscriptionPreview = (over: Record<string, unknown> = {}) => {
  const { requestId: _ignored, ...rest } = form(over);
  void _ignored;
  return { subscriptionId: ID, ...rest };
};
const seatPurchasePreview = (over: Record<string, unknown> = {}) => ({
  ...subscriptionPreview(over),
  seatPurchaseId: ID,
});
const licenseLotPreview = (over: Record<string, unknown> = {}) => {
  const { requestId: _ignored, ...rest } = form(over);
  void _ignored;
  return { licenseLotId: ID, ...rest };
};

/**
 * The routes of purchase invoices (`PI-1`, `QĐ-111u`): who may call each, and what a body or a query must carry, judged before anything is read
 * (e2e, no database). What a submission reads and keeps, the label and the department that bears it are proved by
 * `purchase-invoice.integration-spec.ts`.
 */
describe('the routes of purchase invoices (e2e, no database)', () => {
  let app: INestApplication<App>;
  const as = (roles: string[]) => bearer(principal(roles));

  beforeAll(async () => {
    app = await createHttpContractApp();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('needs a token to sign and to return, and refuses everyone but Finance with 403', async () => {
    for (const url of [`${URL}/${ID}/confirmation`, `${URL}/${ID}/return`]) {
      const unauthenticated = await request(app.getHttpServer()).post(url).send({ reason: 'x' }).expect(401);
      expect(bodyOf(unauthenticated).error.code).toBe('AUTHENTICATION_REQUIRED');
      for (const roles of [['IT_ADMIN'], ['EMPLOYEE'], ['SUPER_ADMIN']]) {
        const refused = await request(app.getHttpServer())
          .post(url)
          .set('Authorization', as(roles))
          .send({ reason: 'x' })
          .expect(403);
        expect(bodyOf(refused).error.code).toBe('AUTHORIZATION.FORBIDDEN');
      }
    }
  });

  it.each([
    ['no reason', {}],
    ['a blank reason', { reason: '   ' }],
    ['a reason of 1001 characters', { reason: 'x'.repeat(1001) }],
    ['a field the return does not have', { reason: 'x', note: 'y' }],
  ])('refuses a return with %s with 422', async (_name, body) => {
    const response = await request(app.getHttpServer())
      .post(`${URL}/${ID}/return`)
      .set('Authorization', as(['FINANCE']))
      .send(body)
      .expect(422);

    expect(bodyOf(response).error.code).toBe('VALIDATION_ERROR');
  });

  it('refuses a signature or a return whose id is not an id with 422', async () => {
    for (const path of ['confirmation', 'return']) {
      const response = await request(app.getHttpServer())
        .post(`${URL}/hoa-don/${path}`)
        .set('Authorization', as(['FINANCE']))
        .send({ reason: 'x' })
        .expect(422);

      expect(bodyOf(response).error.code).toBe('VALIDATION_ERROR');
    }
  });

  it.each([
    ['request preview', 'post', `${URL}/request/preview`],
    ['request submission', 'post', `${URL}/request`],
    ['subscription preview', 'post', `${URL}/subscription/preview`],
    ['subscription submission', 'post', `${URL}/subscription`],
    ['seat purchase preview', 'post', `${URL}/seat-purchase/preview`],
    ['seat purchase submission', 'post', `${URL}/seat-purchase`],
    ['license lot preview', 'post', `${URL}/license-lot/preview`],
    ['license lot submission', 'post', `${URL}/license-lot`],
    ['resubmission', 'post', `${URL}/${ID}/resubmission`],
    ['list', 'get', URL],
    ['periods without an invoice', 'get', `${URL}/missing-periods`],
    ['detail', 'get', `${URL}/${ID}`],
  ] as const)('needs a token for the %s', async (_name, method, url) => {
    const response = await request(app.getHttpServer())[method](url).expect(401);

    expect(bodyOf(response).error.code).toBe('AUTHENTICATION_REQUIRED');
  });

  it.each([
    ['an employee', ['EMPLOYEE']],
    ['the Super Admin, who never does business work', ['SUPER_ADMIN']],
    ['Finance, who signs but never submits', ['FINANCE']],
  ])('refuses the preview, the submission and the resubmission to %s with 403', async (_name, roles) => {
    for (const [url, body] of [
      [`${URL}/request/preview`, form()],
      [`${URL}/request`, submission()],
      [`${URL}/subscription/preview`, subscriptionPreview()],
      [`${URL}/subscription`, { ...subscriptionPreview(), documentIds: [FILE] }],
      [`${URL}/seat-purchase/preview`, seatPurchasePreview()],
      [`${URL}/seat-purchase`, { ...seatPurchasePreview(), documentIds: [FILE] }],
      [`${URL}/license-lot/preview`, licenseLotPreview()],
      [`${URL}/license-lot`, { ...licenseLotPreview(), documentIds: [FILE] }],
      [`${URL}/${ID}/resubmission`, { ...submission(), requestId: undefined }],
    ] as const) {
      const response = await request(app.getHttpServer())
        .post(url)
        .set('Authorization', as(roles))
        .send(body)
        .expect(403);

      expect(bodyOf(response).error.code).toBe('AUTHORIZATION.FORBIDDEN');
    }
  });

  it.each([
    ['an employee', ['EMPLOYEE']],
    ['the Super Admin', ['SUPER_ADMIN']],
  ])('refuses the list, the periods without an invoice and the detail to %s with 403', async (_name, roles) => {
    for (const url of [URL, `${URL}/missing-periods`, `${URL}/${ID}`]) {
      await request(app.getHttpServer()).get(url).set('Authorization', as(roles)).expect(403);
    }
  });

  it.each([
    ['no file (a purchase invoice needs at least one)', { documentIds: [] }],
    ['twenty-one files (at most twenty)', { documentIds: Array.from({ length: 21 }, () => FILE) }],
    ['a file that is not an id', { documentIds: ['hoa-don.pdf'] }],
    ['no requestId', { requestId: undefined }],
    ['a subscriptionId mixed into request submission', { subscriptionId: ID }],
    ['a month that is not a month', { servicePeriodMonth: '2026-13' }],
    ['a day instead of a month', { servicePeriodMonth: '2026-11-01' }],
    ['a count of 0', { quantity: 0 }],
    ['a count that is not whole', { quantity: 1.5 }],
    ['a payment source the system does not know', { paymentSource: 'CASH' }],
    ['a currency on the dong amount', { netAmount: { amount: '1', currency: 'VND' } }],
    ['a currency of two letters', { unitPriceOriginal: { amount: '15', currency: 'US' } }],
    ['a blank number', { vendorInvoiceNumber: '   ' }],
    ['a number of 65 characters', { vendorInvoiceNumber: 'x'.repeat(65) }],
    ['no date', { issuedOn: undefined }],
    ['a date that does not exist', { issuedOn: '2026-02-30' }],
    ['no price', { netAmount: undefined }],
    ['an amount that is not text', { netAmount: { amount: 100 } }],
    ['a currency on the tax', { deductibleTax: { amount: '1', currency: 'VND' } }],
    ['a currency on the tax that cannot be deducted', { nonDeductibleTax: { amount: '1', currency: 'VND' } }],
    ['a field the form does not have', { departmentId: ID }],
  ])('refuses a submission with %s with 422', async (_name, over) => {
    const response = await request(app.getHttpServer())
      .post(`${URL}/request`)
      .set('Authorization', as(['IT_ADMIN']))
      .send(submission(over))
      .expect(422);

    expect(bodyOf(response).error.code).toBe('VALIDATION_ERROR');
  });

  it('refuses issuedOn before 2000-01-01 with 422 VALIDATION_ERROR on path issuedOn', async () => {
    const response = await request(app.getHttpServer())
      .post(`${URL}/request`)
      .set('Authorization', as(['IT_ADMIN']))
      .send(submission({ issuedOn: '1999-12-31' }))
      .expect(422);

    const error = bodyOf(response).error;
    expect(error.code).toBe('VALIDATION_ERROR');
    expect(JSON.stringify(error.details)).toContain('issuedOn');
  });

  it('VD-22 returns 404 on the removed legacy submit and preview routes', async () => {
    for (const [url, body] of [
      [`${URL}/preview`, form()],
      [URL, submission()],
    ] as const) {
      await request(app.getHttpServer())
        .post(url)
        .set('Authorization', as(['IT_ADMIN']))
        .send(body)
        .expect(404);
    }
  });

  it('VD-12 refuses foreign link fields across the four split preview/submit routes with 422', async () => {
    for (const [url, body] of [
      [`${URL}/subscription/preview`, { ...subscriptionPreview(), seatPurchaseId: ID }],
      [`${URL}/subscription`, { ...subscriptionPreview(), seatPurchaseId: ID, documentIds: [FILE] }],
      [`${URL}/subscription`, { ...subscriptionPreview(), provisioningTaskId: ID, documentIds: [FILE] }],
      [`${URL}/seat-purchase/preview`, subscriptionPreview()],
      [`${URL}/license-lot`, { ...licenseLotPreview(), subscriptionId: ID, documentIds: [FILE] }],
      [`${URL}/request`, { ...submission(), link: { requestId: ID } }],
    ] as const) {
      const response = await request(app.getHttpServer())
        .post(url)
        .set('Authorization', as(['IT_ADMIN']))
        .send(body)
        .expect(422);

      expect(bodyOf(response).error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('refuses a preview that carries files, and a resubmission that names a link field, with 422', async () => {
    for (const [url, body] of [
      [`${URL}/request/preview`, submission()],
      [`${URL}/subscription/preview`, { ...subscriptionPreview(), documentIds: [FILE] }],
      [`${URL}/${ID}/resubmission`, submission()],
    ] as const) {
      const response = await request(app.getHttpServer())
        .post(url)
        .set('Authorization', as(['IT_ADMIN']))
        .send(body)
        .expect(422);

      expect(bodyOf(response).error.code).toBe('VALIDATION_ERROR');
    }
  });

  it.each([
    ['a state the list does not know', { state: 'PAID' }],
    ['a label the list does not know', { label: 'Mua mới' }],
    ['a vendor that is not an id', { vendorId: 'figma' }],
    ['a month that is not a month', { servicePeriodMonth: '11/2026' }],
    ['a page of 0', { page: 0 }],
    ['a page size of 101', { pageSize: 101 }],
  ])('refuses listing with %s with 422', async (_name, query) => {
    for (const roles of [['IT_ADMIN'], ['FINANCE']]) {
      const response = await request(app.getHttpServer())
        .get(URL)
        .query(query)
        .set('Authorization', as(roles))
        .expect(422);

      expect(bodyOf(response).error.code).toBe('VALIDATION_ERROR');
    }
  });

  // PI-2: `missing-periods` is a route of its own and never an id: its query is judged, and the id of the detail is not asked for.
  it.each([
    ['a page of 0', { page: 0 }],
    ['a page size of 101', { pageSize: 101 }],
    ['a page that is not a number', { page: 'one' }],
    ['a filter the list of periods does not have', { state: 'SUBMITTED' }],
  ])('refuses the periods without an invoice with %s with 422, as a query and not as an id', async (_name, query) => {
    for (const roles of [['IT_ADMIN'], ['FINANCE']]) {
      const response = await request(app.getHttpServer())
        .get(`${URL}/missing-periods`)
        .query(query)
        .set('Authorization', as(roles))
        .expect(422);

      const issues = (bodyOf(response).error?.details as { issues: Array<{ path: string }> }).issues;
      expect(bodyOf(response).error.code).toBe('VALIDATION_ERROR');
      expect(issues.map((issue) => issue.path)).not.toContain('id');
    }
  });

  it('refuses a detail whose id is not an id with 422', async () => {
    const response = await request(app.getHttpServer())
      .get(`${URL}/hoa-don`)
      .set('Authorization', as(['FINANCE']))
      .expect(422);

    expect(bodyOf(response).error.code).toBe('VALIDATION_ERROR');
  });

  it('Y1-a describes in openapi.json that the submitter of a returned seat purchase invoice may resubmit it', () => {
    const openapi = JSON.parse(readFileSync(join(__dirname, '../../../openapi.json'), 'utf8')) as {
      paths: Record<
        string,
        Record<string, { operationId?: string; responses?: Record<string, { description?: string }> }>
      >;
    };
    const resubmit = openapi.paths['/api/v1/purchase-invoices/{id}/resubmission']?.post;
    expect(resubmit?.operationId).toBe('purchaseInvoiceResubmit');
    expect(resubmit?.responses?.['201']?.description).toMatch(/returned seat purchase invoice.*submitted/i);
  });
});
