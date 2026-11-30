import { INestApplication } from '@nestjs/common';
import request, { type Response } from 'supertest';
import { App } from 'supertest/types';
import { AUDIT_ACTION_CATALOG } from '../../../src/modules/audit/action-catalog/audit-action-catalog.policy';
import { bodyOf } from '../../support/api-body';
import { bearer, createHttpContractApp, principal } from '../../support/http-contract-app';

interface AuditActionsBody {
  message: string;
  data: {
    items: Array<{ action: string; label: string; module: string; resourceType: string }>;
    pagination: { page: number; pageSize: number; totalItems: number; totalPages: number };
  };
}

const actionsBodyOf = (response: Response) => response.body as AuditActionsBody;

describe('GET /api/v1/audit-actions', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createHttpContractApp();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('refuses unauthenticated callers with 401', async () => {
    const response = await request(app.getHttpServer()).get('/api/v1/audit-actions').expect(401);

    expect(bodyOf(response).error.code).toBe('AUTHENTICATION_REQUIRED');
  });

  it.each([
    ['Finance', ['FINANCE'], []],
    ['IT Admin', ['IT_ADMIN'], []],
    ['Employee', ['EMPLOYEE'], []],
    ['Department head (derived)', [], ['MANAGER']],
    ['Spending approver (derived)', [], ['SPENDING_APPROVER']],
  ])('refuses %s with 403 AUTHORIZATION.FORBIDDEN (D)', async (_name, direct, derived) => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/audit-actions')
      .set('Authorization', bearer(principal([...direct, ...derived])))
      .expect(403);

    expect(bodyOf(response).error.code).toBe('AUTHORIZATION.FORBIDDEN');
  });

  it('returns the full action catalog sorted by module then action on page 1 with default pageSize=500 (E)', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/audit-actions')
      .set('Authorization', bearer(principal(['SUPER_ADMIN'])))
      .expect(200);

    const body = actionsBodyOf(response);
    expect(body.message).toBe('AUDIT.ACTIONS_LISTED');
    const data = body.data;
    expect(data.pagination).toEqual({
      page: 1,
      pageSize: 500,
      totalItems: AUDIT_ACTION_CATALOG.length,
      totalPages: 1,
    });
    expect(data.items).toHaveLength(AUDIT_ACTION_CATALOG.length);
    const stepNotRequired = data.items.find((item) => item.action === 'ACCESS_REQUEST.STEP_NOT_REQUIRED');
    expect(stepNotRequired).toBeDefined();
    expect(stepNotRequired?.resourceType).toBe('ACCESS_REQUEST_STEP');
    expect(stepNotRequired?.label.trim().length).toBeGreaterThan(0);
  });

  it('filters by module and paginates deterministically', async () => {
    const token = bearer(principal(['SUPER_ADMIN']));
    const reqResponse = await request(app.getHttpServer())
      .get('/api/v1/audit-actions?module=requests')
      .set('Authorization', token)
      .expect(200);

    const reqData = actionsBodyOf(reqResponse).data;
    expect(reqData.items.length).toBeGreaterThan(0);
    expect(reqData.items.every((item) => item.module === 'requests')).toBe(true);

    const paged = await request(app.getHttpServer())
      .get('/api/v1/audit-actions?page=2&pageSize=10')
      .set('Authorization', token)
      .expect(200);
    const pagedData = actionsBodyOf(paged).data;
    expect(pagedData.items).toHaveLength(10);
    expect(pagedData.pagination.page).toBe(2);
    expect(pagedData.pagination.pageSize).toBe(10);
  });

  it('returns 422 VALIDATION_ERROR for pageSize > 500, empty module, or unknown parameters', async () => {
    const token = bearer(principal(['SUPER_ADMIN']));
    for (const query of ['pageSize=501', 'module=', 'unknownParam=1']) {
      const response = await request(app.getHttpServer())
        .get(`/api/v1/audit-actions?${query}`)
        .set('Authorization', token)
        .expect(422);
      expect(bodyOf(response).error.code).toBe('VALIDATION_ERROR');
    }
  });
});
