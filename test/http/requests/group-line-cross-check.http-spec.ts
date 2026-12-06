import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { GroupNeedDecisionService } from '../../../src/modules/requests/group-line-decisions/group-need-decision.service';
import { GroupSpendDecisionService } from '../../../src/modules/requests/group-line-decisions/group-spend-decision.service';
import { PolicyCrossCheckUnconfirmedError } from '../../../src/modules/requests/policy-cross-check/policy-cross-check.errors';
import { bearer, createHttpContractApp, principal } from '../../support/http-contract-app';
import { bodyOf } from '../../support/api-body';

const id = '11111111-1111-4111-8111-111111111111';
const employeeId = '22222222-2222-4222-8222-222222222222';
const body = {
  lines: [{ employeeId, decision: 'APPROVE' }],
  checklist: { policyVersionId: id, answers: [] },
  analysisId: id,
};

describe.each(['1.2', '1.7'] as const)('W5a group %s HTTP boundary (no database)', (step) => {
  let app: INestApplication<App>;
  const decide = jest.fn();
  const questionCode = `${step}-08`;
  const confirmation = { employeeId, questionCode, note: 'Both needed' };
  const url = `/api/v1/access-requests/${id}/${step === '1.2' ? 'line-need-decisions' : 'line-spend-decisions'}`;
  beforeAll(async () => {
    app = await createHttpContractApp({
      overrides: [
        { token: step === '1.2' ? GroupNeedDecisionService : GroupSpendDecisionService, useValue: { decide } },
      ],
    });
  });
  afterAll(() => app?.close());
  beforeEach(() => {
    decide.mockReset().mockRejectedValue(
      new PolicyCrossCheckUnconfirmedError([
        {
          requestId: id,
          lineEmployeeId: employeeId,
          questionCode,
          answer: 'YES',
          systemResult: 'FAIL',
          factCode: 'SAME_GROUP_HELD',
          heldPlanName: 'Editor Pro',
        },
      ]),
    );
  });
  const post = (extra: object = {}) =>
    request(app.getHttpServer())
      .post(url)
      .set('Authorization', bearer(principal([step === '1.2' ? 'MANAGER' : 'SPENDING_APPROVER'])))
      .send({ ...body, ...extra });
  it.each(['web', 'mobile'])('returns safe 422 person evidence on %s and forwards metadata', async (channel) => {
    const response = await post({ confirmations: [confirmation] })
      .set('X-Client-Platform', channel)
      .set('Accept-Language', 'en')
      .expect(422);
    const { requestId, ...error } = bodyOf(response).error;
    expect(requestId).toMatch(/\S/);
    expect(error).toEqual({
      code: 'POLICY.CROSS_CHECK_UNCONFIRMED',
      message: 'Cross-check mismatches must be confirmed before approval.',
      details: {
        mismatches: [
          { requestId: id, employeeId, questionCode, factCode: 'SAME_GROUP_HELD', heldPlanName: 'Editor Pro' },
        ],
      },
    });
    expect(decide).toHaveBeenCalledWith(
      expect.anything(),
      id,
      expect.objectContaining({ analysisId: id, confirmations: [confirmation] }),
    );
  });
  it('accepts 100 confirmations and reaches domain validation', async () => {
    const response = await post({ confirmations: Array(100).fill(confirmation) }).expect(422);
    expect(bodyOf(response).error.code).toBe('POLICY.CROSS_CHECK_UNCONFIRMED');
    expect(decide).toHaveBeenCalledTimes(1);
  });
  it.each([
    { confirmations: Array(101).fill(confirmation) },
    { confirmations: [{ ...confirmation, employeeId: 'invalid' }] },
    { confirmations: [{ ...confirmation, note: '' }] },
    { confirmations: [{ ...confirmation, note: 'x'.repeat(501) }] },
    { confirmations: [{ ...confirmation, requestId: id }] },
    { analysisId: 'invalid' },
  ])('refuses invalid metadata before invoking the decision %j', async (extra) => {
    const response = await post(extra).expect(422);
    expect(bodyOf(response).error.code).toBe('VALIDATION_ERROR');
    expect(decide).not.toHaveBeenCalled();
  });
});
