import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { createOpenApiDocument } from '../../../src/app/configure-application';
import { APP_ERROR_MESSAGES, APP_SUCCESS_MESSAGES } from '../../../src/app/messages/app-user-messages';
import { MoneyMalformedError } from '../../../src/core/money/money.errors';
import { TransientDatabaseError } from '../../../src/infrastructure/database/transaction-runner';
import { BudgetNotAReaderError } from '../../../src/modules/budgets/budget/budget.errors';
import { VersionViewService } from '../../../src/modules/budgets/budget/version-view.service';
import { PlanNameTakenError } from '../../../src/modules/catalog/plan/plan.errors';
import { PlanService } from '../../../src/modules/catalog/plan/plan.service';
import { ParameterValueInvalidError } from '../../../src/modules/operating-parameters/operating-parameters.errors';
import { ParameterChangeService } from '../../../src/modules/operating-parameters/parameter-change.service';
import { PolicyNotFoundError } from '../../../src/modules/policies/library/library.errors';
import { PolicyReadingQueryService } from '../../../src/modules/policies/reading/policy-reading-query.service';
import { SpendNotInQueueError } from '../../../src/modules/requests/spend/spend.errors';
import { SpendBatchService } from '../../../src/modules/requests/spend-submission/spend-batch.service';
import { bodyOf } from '../../support/api-body';
import { bearer, createHttpContractApp, principal, UNAVAILABLE_TOKEN } from '../../support/http-contract-app';
import { OPENAPI_DOCUMENT_BUDGET_MS } from '../../support/openapi-document-budget';

const UUID_1 = '11111111-1111-4111-8111-111111111111';
const setParamService = { set: jest.fn() };
const planService = {
  declare: jest.fn(),
  update: jest.fn(),
  getDetail: jest.fn(),
  list: jest.fn(),
};
const policyQueryService = {
  list: jest.fn(),
  detail: jest.fn(),
};
const spendBatchService = {
  submit: jest.fn(),
};
const versionViewService = {
  list: jest.fn(),
};

describe('API localized messages by Accept-Language (W6-16)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createHttpContractApp({
      overrides: [
        { token: ParameterChangeService, useValue: setParamService },
        { token: PlanService, useValue: planService },
        { token: PolicyReadingQueryService, useValue: policyQueryService },
        { token: SpendBatchService, useValue: spendBatchService },
        { token: VersionViewService, useValue: versionViewService },
      ],
    });
  }, OPENAPI_DOCUMENT_BUDGET_MS);

  afterAll(async () => {
    await app?.close();
  });

  beforeEach(() => jest.clearAllMocks());

  it('Ca A: defaults to vi when Accept-Language is omitted and returns Vietnamese for errors and successes', async () => {
    const okRes = await request(app.getHttpServer())
      .get('/api/v1/audit-actions')
      .set('Authorization', bearer(principal(['SUPER_ADMIN'])))
      .expect(200);

    expect(okRes.headers['content-language']).toBe('vi');
    expect(okRes.body).toMatchObject({
      success: true,
      message: 'AUDIT.ACTIONS_LISTED',
      messageText: APP_SUCCESS_MESSAGES['AUDIT.ACTIONS_LISTED'].vi,
    });

    const viRes = await request(app.getHttpServer())
      .get('/api/v1/audit-actions?page=0')
      .set('Authorization', bearer(principal(['SUPER_ADMIN'])))
      .set('Accept-Language', 'vi-VN,vi;q=0.9')
      .expect(422);

    expect(viRes.headers['content-language']).toBe('vi');
    expect(bodyOf(viRes).error.code).toBe('VALIDATION_ERROR');
    expect(bodyOf(viRes).error.message).toBe(APP_ERROR_MESSAGES.VALIDATION_ERROR.vi);
  });

  it('Ca B: returns English error.message and messageText when Accept-Language is en while keeping keys unchanged', async () => {
    const okRes = await request(app.getHttpServer())
      .get('/api/v1/audit-actions')
      .set('Authorization', bearer(principal(['SUPER_ADMIN'])))
      .set('Accept-Language', 'en-US,en;q=0.9')
      .expect(200);

    expect(okRes.headers['content-language']).toBe('en');
    expect(okRes.body).toMatchObject({
      success: true,
      message: 'AUDIT.ACTIONS_LISTED',
      messageText: APP_SUCCESS_MESSAGES['AUDIT.ACTIONS_LISTED'].en,
    });

    setParamService.set.mockRejectedValueOnce(
      new ParameterValueInvalidError('APPROVAL_SLA_WORKING_DAYS', 'OUT_OF_RANGE'),
    );
    const errRes = await request(app.getHttpServer())
      .put('/api/v1/operating-parameters/APPROVAL_SLA_WORKING_DAYS')
      .set('Authorization', bearer(principal(['SUPER_ADMIN'])))
      .set('Accept-Language', 'en')
      .send({ value: 0, reason: 'Bad value' })
      .expect(422);

    expect(errRes.headers['content-language']).toBe('en');
    expect(errRes.headers['vary']).toContain('Accept-Language');
    expect(bodyOf(errRes).error.code).toBe('PARAMETER.VALUE_INVALID');
    expect(bodyOf(errRes).error.message).toBe('The value is not allowed for APPROVAL_SLA_WORKING_DAYS: out of range.');
  });

  it.each([
    ['unsupported fr', 'fr-FR,fr;q=0.9'],
    ['q=0 rejects en', 'en;q=0,vi;q=0.5'],
    ['header > 256 chars', 'en,'.repeat(100)],
  ])('Ca C: invalid/unsupported Accept-Language (%s) falls back to vi', async (_label, header) => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/audit-actions')
      .set('Authorization', bearer(principal(['SUPER_ADMIN'])))
      .set('Accept-Language', header)
      .expect(200);

    expect(response.headers['content-language']).toBe('vi');
    expect((response.body as { messageText: string | null }).messageText).toBe(
      APP_SUCCESS_MESSAGES['AUDIT.ACTIONS_LISTED'].vi,
    );
  });

  it('Ca D: interpolates {var} from details, keeps legacy English for untranslated error codes, and sets messageText null on untranslated success keys', async () => {
    setParamService.set.mockRejectedValueOnce(
      new ParameterValueInvalidError('APPROVAL_SLA_WORKING_DAYS', 'OUT_OF_RANGE'),
    );
    const interpolated = await request(app.getHttpServer())
      .put('/api/v1/operating-parameters/APPROVAL_SLA_WORKING_DAYS')
      .set('Authorization', bearer(principal(['SUPER_ADMIN'])))
      .send({ value: 0, reason: 'Bad value' })
      .expect(422);

    expect(interpolated.headers['content-language']).toBe('vi');
    expect(interpolated.headers['vary']).toContain('Accept-Language');
    expect(bodyOf(interpolated).error.message).toBe('Giá trị tham số không hợp lệ: ngoài phạm vi cho phép.');
    expect(bodyOf(interpolated).error.message).not.toContain('APPROVAL_SLA_WORKING_DAYS');

    planService.declare.mockRejectedValueOnce(new PlanNameTakenError());
    const outOfScopeErr = await request(app.getHttpServer())
      .post('/api/v1/plans')
      .set('Authorization', bearer(principal(['IT_ADMIN'])))
      .send({ applicationId: UUID_1, name: 'Pro', provisioningType: 'K5' })
      .expect(409);

    expect(outOfScopeErr.headers['content-language']).toBe('vi');
    expect(bodyOf(outOfScopeErr).error.code).toBe('PLAN.NAME_TAKEN');
    expect(bodyOf(outOfScopeErr).error.message).toBe('The application already has a plan with this name.');

    const outOfScopeOk = await request(app.getHttpServer()).get('/api/v1/health/live').expect(200);
    expect(outOfScopeOk.headers['content-language']).toBe('vi');
    expect(outOfScopeOk.body).toEqual({
      success: true,
      message: 'HEALTH.LIVENESS_CHECKED',
      messageText: null,
      data: { status: 'ok' },
    });
  });

  it('Ca E: translates common error codes on every route in vi/default and preserves raw responses unwrapped', async () => {
    const unauth = await request(app.getHttpServer()).post('/api/v1/plans').send({}).expect(401);
    expect(bodyOf(unauth).error.code).toBe('AUTHENTICATION_REQUIRED');
    expect(bodyOf(unauth).error.message).toBe(APP_ERROR_MESSAGES.AUTHENTICATION_REQUIRED.vi);

    const forbidden = await request(app.getHttpServer())
      .post('/api/v1/plans')
      .set('Authorization', bearer(principal(['EMPLOYEE'])))
      .send({})
      .expect(403);
    expect(bodyOf(forbidden).error.code).toBe('AUTHORIZATION.FORBIDDEN');
    expect(bodyOf(forbidden).error.message).toBe(APP_ERROR_MESSAGES['AUTHORIZATION.FORBIDDEN'].vi);

    const tokenUnavailable = await request(app.getHttpServer())
      .get('/api/v1/plans')
      .set('Authorization', `Bearer ${UNAVAILABLE_TOKEN}`)
      .expect(503);
    expect(bodyOf(tokenUnavailable).error.code).toBe('TOKEN_VERIFICATION_UNAVAILABLE');
    expect(bodyOf(tokenUnavailable).error.message).toBe(APP_ERROR_MESSAGES.TOKEN_VERIFICATION_UNAVAILABLE.vi);

    setParamService.set.mockRejectedValueOnce(new TransientDatabaseError('40P01', new Error('deadlock')));
    const outage = await request(app.getHttpServer())
      .put('/api/v1/operating-parameters/APPROVAL_SLA_WORKING_DAYS')
      .set('Authorization', bearer(principal(['SUPER_ADMIN'])))
      .send({ value: 2, reason: 'Retry' })
      .expect(503);
    expect(bodyOf(outage).error.code).toBe('SERVICE_UNAVAILABLE');
    expect(bodyOf(outage).error.message).toBe(APP_ERROR_MESSAGES.SERVICE_UNAVAILABLE.vi);

    policyQueryService.detail.mockRejectedValueOnce(new PolicyNotFoundError());
    const rawErr = await request(app.getHttpServer())
      .get('/api/v1/policies/MISSING/document')
      .set('Authorization', bearer(principal(['EMPLOYEE'])))
      .expect(404);
    expect(rawErr.headers['content-language']).toBe('vi');
    expect(bodyOf(rawErr).error.code).toBe('POLICY.NOT_FOUND');
    expect(bodyOf(rawErr).error.message).toBe(APP_ERROR_MESSAGES['POLICY.NOT_FOUND'].vi);

    policyQueryService.detail.mockResolvedValueOnce({
      id: UUID_1,
      code: 'POL-MF1',
      title: 'Chính sách cấp phát',
      versionNumber: 1,
      isCurrent: true,
      publishedAt: '2026-11-20T09:30:00.000Z',
      changeNote: 'Quyết định số 01',
      publishedByAppUserId: null,
      requiresReacknowledgement: false,
      applicableRoles: ['EMPLOYEE'],
      content: {
        sections: [{ heading: 'Mục 1', body: 'Nội dung quy định.' }],
        steps: [],
      },
      myAcknowledgement: 'PENDING',
    });
    const rawOk = await request(app.getHttpServer())
      .get('/api/v1/policies/POL-MF1/document')
      .set('Authorization', bearer(principal(['EMPLOYEE'])))
      .buffer(true)
      .parse((res, done) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => done(null, Buffer.concat(chunks)));
      })
      .expect(200);
    const rawText = (rawOk.body as Buffer).toString('utf8');
    expect(rawText).toContain('# POL-MF1 (v1) — Chính sách cấp phát');
    expect(rawText).not.toContain('"success"');
    expect(rawOk.headers['content-type']).toBe('text/markdown; charset=utf-8');
    expect(rawOk.headers['content-language']).toBeUndefined();
    expect(String(rawOk.headers['vary'] ?? '')).not.toContain('Accept-Language');
  });

  it('Ca H: keeps custom VALIDATION_ERROR messages verbatim with Accept-Language: en, sets Vary, and localizes Request/Spend variable errors (SPEND.NOT_IN_QUEUE)', async () => {
    setParamService.set.mockRejectedValueOnce(new MoneyMalformedError('value'));
    const customValidation = await request(app.getHttpServer())
      .put('/api/v1/operating-parameters/APPROVAL_SLA_WORKING_DAYS')
      .set('Authorization', bearer(principal(['SUPER_ADMIN'])))
      .set('Accept-Language', 'en')
      .send({ value: 0, reason: 'Bad decimal' })
      .expect(422);

    expect(customValidation.headers['content-language']).toBe('en');
    expect(customValidation.headers['vary']).toContain('Accept-Language');
    expect(bodyOf(customValidation).error.code).toBe('VALIDATION_ERROR');
    expect(bodyOf(customValidation).error.message).toBe('An amount is a plain decimal string such as "1200.00".');

    spendBatchService.submit.mockRejectedValueOnce(new SpendNotInQueueError(UUID_1));
    const spendVi = await request(app.getHttpServer())
      .post('/api/v1/spend-batches')
      .set('Authorization', bearer(principal(['MANAGER'])))
      .send({ requestIds: [UUID_1] })
      .expect(409);

    expect(spendVi.headers['content-language']).toBe('vi');
    expect(spendVi.headers['vary']).toContain('Accept-Language');
    expect(bodyOf(spendVi).error.code).toBe('SPEND.NOT_IN_QUEUE');
    expect(bodyOf(spendVi).error.message).toBe(`Yêu cầu ${UUID_1} không ở hàng chờ chuyển duyệt chi.`);

    spendBatchService.submit.mockRejectedValueOnce(new SpendNotInQueueError(UUID_1));
    const spendEn = await request(app.getHttpServer())
      .post('/api/v1/spend-batches')
      .set('Authorization', bearer(principal(['MANAGER'])))
      .set('Accept-Language', 'en')
      .send({ requestIds: [UUID_1] })
      .expect(409);

    expect(spendEn.headers['content-language']).toBe('en');
    expect(spendEn.headers['vary']).toContain('Accept-Language');
    expect(bodyOf(spendEn).error.code).toBe('SPEND.NOT_IN_QUEUE');
    expect(bodyOf(spendEn).error.message).toBe(`The request ${UUID_1} is not waiting to be sent on.`);
  });

  it('Ca I: translates catalog codes with custom messages (AUTHORIZATION.FORBIDDEN on budget versions) in vi/default while keeping custom wording in en', async () => {
    versionViewService.list.mockRejectedValueOnce(new BudgetNotAReaderError());
    const viForbidden = await request(app.getHttpServer())
      .get('/api/v1/budget-versions')
      .set('Authorization', bearer(principal(['EMPLOYEE'])))
      .expect(403);

    expect(viForbidden.headers['content-language']).toBe('vi');
    expect(viForbidden.headers['vary']).toContain('Accept-Language');
    expect(bodyOf(viForbidden).error.code).toBe('AUTHORIZATION.FORBIDDEN');
    expect(bodyOf(viForbidden).error.message).toBe(APP_ERROR_MESSAGES['AUTHORIZATION.FORBIDDEN'].vi);

    versionViewService.list.mockRejectedValueOnce(new BudgetNotAReaderError());
    const enForbidden = await request(app.getHttpServer())
      .get('/api/v1/budget-versions')
      .set('Authorization', bearer(principal(['EMPLOYEE'])))
      .set('Accept-Language', 'en')
      .expect(403);

    expect(enForbidden.headers['content-language']).toBe('en');
    expect(enForbidden.headers['vary']).toContain('Accept-Language');
    expect(bodyOf(enForbidden).error.code).toBe('AUTHORIZATION.FORBIDDEN');
    expect(bodyOf(enForbidden).error.message).toBe(
      'Only Finance and the spending approver read the versions of a budget.',
    );
  });

  it('Ca G: OpenAPI info.description documents Accept-Language, Content-Language, and messageText while OpenAPI examples stay English', () => {
    const doc = createOpenApiDocument(app);
    expect(doc.info.description).toContain('Accept-Language');
    expect(doc.info.description).toContain('Content-Language');
    expect(doc.info.description).toContain('messageText');
    const authExample = (
      doc.paths['/api/v1/audit-actions']?.get?.responses?.['401'] as
        | {
            content?: {
              'application/json'?: { examples?: Record<string, { value?: { error?: { message?: string } } }> };
            };
          }
        | undefined
    )?.content?.['application/json']?.examples?.AUTHENTICATION_REQUIRED;
    expect(authExample?.value?.error?.message).toBe('A Bearer access token is required.');
  });
});
