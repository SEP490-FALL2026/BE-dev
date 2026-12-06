import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { DecisionAnalysisError } from '../../../src/modules/ai-assist/decision-analysis/decision-analysis.errors';
import { DecisionAnalysisService } from '../../../src/modules/ai-assist/decision-analysis/decision-analysis.service';
import { bodyOf } from '../../support/api-body';
import { bearer, createHttpContractApp, principal } from '../../support/http-contract-app';

const id = '6e49d348-cf03-4e20-8d60-b073c9cd08a4';
const route = `/api/v1/access-requests/${id}/decision-analysis`;

describe('decision analysis HTTP contract', () => {
  let app: INestApplication<App>;
  const forRequest = jest.fn();
  const list = jest.fn().mockResolvedValue({
    items: [],
    pagination: { totalItems: 0, totalPages: 0, page: 1, pageSize: 20 },
    truncated: false,
  });
  const get = (url: string) =>
    request(app.getHttpServer())
      .get(url)
      .set('Authorization', bearer(principal(['MANAGER'])));

  beforeAll(async () => {
    app = await createHttpContractApp({
      overrides: [{ token: DecisionAnalysisService, useValue: { forRequest, list } }],
    });
  });
  afterAll(async () => app?.close());

  it.each([
    ['NOT_STEP_HOLDER', 403],
    ['NOT_FOUND', 404],
    ['EMPLOYEE_REQUIRED', 422],
  ] as const)('maps %s to %s', async (reason, status) => {
    forRequest.mockRejectedValueOnce(new DecisionAnalysisError(reason));
    const response = await get(route).expect(status);
    expect(bodyOf(response).error.code).toBe(`DECISION_ANALYSIS.${reason}`);
  });

  it('rejects an unknown severity filter', async () => {
    const response = await get('/api/v1/decision-analyses?level=HIGH').expect(422);
    expect(bodyOf(response).error.code).toBe('VALIDATION_ERROR');
  });

  it('parses multiple levels and writes the list envelope', async () => {
    const response = await get('/api/v1/decision-analyses?level=CONSIDER,ASK_MORE').expect(200);
    expect(bodyOf(response).message).toBe('DECISION_ANALYSIS.LISTED');
    const principalId: unknown = expect.any(String);
    expect(list).toHaveBeenCalledWith(
      expect.objectContaining({ employeeId: principalId }),
      { page: 1, pageSize: 20, levels: ['CONSIDER', 'ASK_MORE'] },
      'vi',
    );
  });

  it('selects English for a request card without changing the message key', async () => {
    forRequest.mockRejectedValueOnce(new DecisionAnalysisError('NOT_FOUND'));
    await get(route).set('Accept-Language', 'en-US').expect(404);
    expect(forRequest).toHaveBeenLastCalledWith(expect.any(Object), id, undefined, 'en');
  });
});
