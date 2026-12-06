import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { RequestTimingService } from '../../../src/modules/requests/timing/request-timing.service';
import { bodyOf } from '../../support/api-body';
import { bearer, createHttpContractApp, principal } from '../../support/http-contract-app';
import { OPENAPI_DOCUMENT_BUDGET_MS } from '../../support/openapi-document-budget';

const SUMMARY = '/api/v1/access-request-timing-summary';

const SAMPLE_SUMMARY = {
  window: { from: '2026-10-01', to: '2026-10-31' },
  counted: 3,
  medianTotalSeconds: 200,
  medianApprovalSeconds: 100,
  medianGrantSeconds: 100,
  segments: {
    NEED: { count: 3, medianSeconds: 50 },
    IT_ASSESSMENT: { count: 0, medianSeconds: null },
    QUEUE_WAIT: { count: 2, medianSeconds: 25 },
    SPEND_DECISION: { count: 3, medianSeconds: 40 },
    GRANT: { count: 3, medianSeconds: 100 },
  },
  excludedHeadWaitSeconds: 3600,
  unclosedWaits: 0,
  requesterBecameHeadSteps: 1,
  renewals: { count: 1, medianApprovalSeconds: 600 },
};

const timingService = {
  timingsOf: jest.fn(),
  summary: jest.fn(() => Promise.resolve(SAMPLE_SUMMARY)),
};

describe('GET /api/v1/access-request-timing-summary (W6-13)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createHttpContractApp({
      overrides: [{ token: RequestTimingService, useValue: timingService }],
    });
  }, OPENAPI_DOCUMENT_BUDGET_MS);

  afterAll(async () => {
    await app?.close();
  });

  beforeEach(() => jest.clearAllMocks());

  it('refuses unauthenticated callers with 401', async () => {
    const response = await request(app.getHttpServer()).get(`${SUMMARY}?from=2026-10-01&to=2026-10-31`).expect(401);

    expect(bodyOf(response).error.code).toBe('AUTHENTICATION_REQUIRED');
  });

  it.each([
    ['IT Admin', ['IT_ADMIN'], []],
    ['Finance', ['FINANCE'], []],
    ['Employee', ['EMPLOYEE'], []],
    ['Department head (derived)', [], ['MANAGER']],
    ['Spending approver (derived)', [], ['SPENDING_APPROVER']],
  ])('refuses %s with 403 AUTHORIZATION.FORBIDDEN (G)', async (_name, direct, derived) => {
    const response = await request(app.getHttpServer())
      .get(`${SUMMARY}?from=2026-10-01&to=2026-10-31`)
      .set('Authorization', bearer(principal([...direct, ...derived])))
      .expect(403);

    expect(bodyOf(response).error.code).toBe('AUTHORIZATION.FORBIDDEN');
    expect(timingService.summary).not.toHaveBeenCalled();
  });

  it('returns the KPI-2 median summary for SUPER_ADMIN and forwards optional departmentId', async () => {
    const departmentId = '00000000-0000-4000-8000-000000000010';
    const response = await request(app.getHttpServer())
      .get(`${SUMMARY}?from=2026-10-01&to=2026-10-31&departmentId=${departmentId}`)
      .set('Authorization', bearer(principal(['SUPER_ADMIN'])))
      .expect(200);

    expect(timingService.summary).toHaveBeenCalledWith(expect.any(Object), {
      from: '2026-10-01',
      to: '2026-10-31',
      departmentId,
    });
    expect(response.body).toEqual({
      success: true,
      message: 'ACCESS_REQUEST.TIMING_SUMMARY_FETCHED',
      messageText: 'Đã lấy thống kê thời gian xử lý yêu cầu.',
      data: SAMPLE_SUMMARY,
    });
  });

  it('refuses a window longer than 366 days (367 -> 422), reversed dates, missing params, or bad departmentId (F)', async () => {
    const token = bearer(principal(['SUPER_ADMIN']));
    for (const query of [
      'from=2026-01-01&to=2027-01-03',
      'from=2026-10-10&to=2026-10-01',
      'from=2026-02-30&to=2026-03-05',
      'from=2026-10-01',
      'from=2026-10-01&to=2026-10-05&departmentId=not-a-uuid',
      'from=2026-10-01&to=2026-10-05&extra=1',
    ]) {
      const response = await request(app.getHttpServer())
        .get(`${SUMMARY}?${query}`)
        .set('Authorization', token)
        .expect(422);
      expect(bodyOf(response).error.code).toBe('VALIDATION_ERROR');
    }
    expect(timingService.summary).not.toHaveBeenCalled();
  });

  it('maps database outage to 503 SERVICE_UNAVAILABLE', async () => {
    timingService.summary.mockRejectedValueOnce(new Error('Query read timeout'));

    const response = await request(app.getHttpServer())
      .get(`${SUMMARY}?from=2026-10-01&to=2026-10-31`)
      .set('Authorization', bearer(principal(['SUPER_ADMIN'])))
      .expect(503);

    expect(bodyOf(response).error.code).toBe('SERVICE_UNAVAILABLE');
  });
});
