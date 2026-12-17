import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { createOpenApiDocument } from '../../../src/app/configure-application';
import { bearer, createHttpContractApp, principal } from '../../support/http-contract-app';
import { OPENAPI_DOCUMENT_BUDGET_MS } from '../../support/openapi-document-budget';

const ID = '11111111-1111-4111-8111-111111111111';

describe('retired new-software case-B flow and R2/R12 OpenAPI schemas (VD-17, VD-18)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createHttpContractApp();
  }, OPENAPI_DOCUMENT_BUDGET_MS);

  afterAll(async () => {
    await app?.close();
  });

  it.each<[string, 'get' | 'post' | 'put', string, string]>([
    ['accessRequestPropose', 'post', '/api/v1/access-requests/proposals', 'EMPLOYEE'],
    ['accessRequestAssessmentGet', 'get', `/api/v1/access-requests/${ID}/assessment`, 'IT_ADMIN'],
    ['accessRequestAssessmentSave', 'put', `/api/v1/access-requests/${ID}/assessment`, 'IT_ADMIN'],
    ['accessRequestAssessmentComplete', 'post', `/api/v1/access-requests/${ID}/assessment/completion`, 'IT_ADMIN'],
    ['accessRequestAssessmentReject', 'post', `/api/v1/access-requests/${ID}/assessment/rejection`, 'IT_ADMIN'],
    ['accessRequestInternalRegister', 'post', `/api/v1/access-requests/${ID}/internal-registration`, 'IT_ADMIN'],
    ['accessRequestCatalogLink', 'post', `/api/v1/access-requests/${ID}/catalog-link`, 'IT_ADMIN'],
    ['assessmentQueueList', 'get', '/api/v1/assessment-queue', 'IT_ADMIN'],
    ['assessmentQueueDepartmentList', 'get', '/api/v1/assessment-queue/departments', 'IT_ADMIN'],
    ['assessmentDecisionList', 'get', '/api/v1/assessment-decisions', 'IT_ADMIN'],
  ])('VD-17: %s (%s %s) returns 404 after R12 removal', async (_operationId, method, path, role) => {
    await request(app.getHttpServer())
      [method](path)
      .set('Authorization', bearer(principal([role])))
      .send({})
      .expect(404);
  });

  it('VD-18: OpenAPI schemas contain no retired case-B request values and expose NEW_APPLICATION on department software proposals', () => {
    const document = createOpenApiDocument(app);
    const serialized = JSON.stringify(document);

    for (const retired of ['NEW_SOFTWARE', 'AWAITING_IT_ASSESSMENT', 'IT_REJECTED', 'IT_ASSESSMENT']) {
      expect(serialized).not.toContain(`"${retired}"`);
    }

    const proposalRoute = JSON.stringify(document.paths['/api/v1/department-software-proposals']);
    expect(proposalRoute).toContain('NEW_APPLICATION');
  });
});
