import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { SpendDecisionService } from '../../../src/modules/requests/spend-approval/spend-decision.service';
import { SpendBatchDecisionService } from '../../../src/modules/requests/spend-approval/spend-batch-decision.service';
import { TicketSpendDecisionService } from '../../../src/modules/requests/spend-approval/ticket-spend-decision.service';
import { PolicyDecisionReasonRequiredError } from '../../../src/modules/policies/public/policy-checklist.errors';
import { PolicyCrossCheckUnconfirmedError } from '../../../src/modules/requests/policy-cross-check/policy-cross-check.errors';
import { bodyOf } from '../../support/api-body';
import { bearer, createHttpContractApp, principal } from '../../support/http-contract-app';

const id = '11111111-1111-4111-8111-111111111111';
const second = '22222222-2222-4222-8222-222222222222';
const foreign = '33333333-3333-4333-8333-333333333333';
const singleUrl = `/api/v1/access-requests/${id}/spend-approval`;
const body = { decision: 'APPROVE', checklist: { policyVersionId: id, answers: [] }, analysisId: foreign };
const confirmation = { requestId: foreign, questionCode: '1.7-08', note: 'Another request' };
const evidence = {
  questionCode: '1.7-08',
  factCode: 'SAME_GROUP_HELD',
  heldPlanName: 'Editor Pro',
  groupName: 'Design',
};
const results = [
  { requestId: id, outcome: 'SKIPPED', reason: 'CROSS_CHECK_UNCONFIRMED', mismatches: [evidence] },
  { requestId: second, outcome: 'SKIPPED', reason: 'CROSS_CHECK_PENDING' },
];

describe('W5a spend cross-check HTTP contracts (no database)', () => {
  let app: INestApplication<App>;
  const decide = jest.fn();
  const batchDecide = jest.fn();
  const ticketDecide = jest.fn();
  beforeAll(async () => {
    app = await createHttpContractApp({
      overrides: [
        { token: SpendDecisionService, useValue: { decide } },
        { token: SpendBatchDecisionService, useValue: { decide: batchDecide } },
        { token: TicketSpendDecisionService, useValue: { decide: ticketDecide } },
      ],
    });
  });
  afterAll(() => app?.close());
  beforeEach(() => {
    decide.mockReset();
    decide.mockRejectedValue(
      new PolicyCrossCheckUnconfirmedError([
        {
          requestId: id,
          lineEmployeeId: null,
          questionCode: '1.7-08',
          systemResult: 'FAIL',
          answer: 'YES',
          factCode: 'SAME_GROUP_HELD',
          heldPlanName: 'Editor Pro',
          groupName: 'Design',
        },
      ]),
    );
    batchDecide.mockReset().mockResolvedValue(results);
    ticketDecide.mockReset().mockResolvedValue(results);
  });
  const auth = () => bearer(principal(['SPENDING_APPROVER']));
  it.each(['web', 'mobile'])('maps an unconfirmed conflict to safe 422 evidence on %s', async (channel) => {
    const response = await request(app.getHttpServer())
      .post(singleUrl)
      .set('Authorization', auth())
      .set('X-Client-Platform', channel)
      .set('Accept-Language', 'en')
      .send({ ...body, confirmations: [confirmation] })
      .expect(422);
    const { requestId, ...error } = bodyOf(response).error;
    expect(requestId).toMatch(/\S/);
    expect(error).toEqual({
      code: 'POLICY.CROSS_CHECK_UNCONFIRMED',
      message: 'Cross-check mismatches must be confirmed before approval.',
      details: { mismatches: [{ requestId: id, ...evidence }] },
    });
    expect(decide).toHaveBeenCalledWith(
      expect.anything(),
      id,
      expect.objectContaining({ analysisId: foreign, confirmations: [confirmation] }),
      undefined,
      { mode: 'ENFORCE', confirmations: [confirmation] },
    );
  });
  it.each([
    { confirmations: [confirmation, confirmation] },
    { confirmations: [{ ...confirmation, note: '' }] },
    { confirmations: [{ ...confirmation, note: 'x'.repeat(501) }] },
    { confirmations: [{ ...confirmation, questionCode: 'x'.repeat(31) }] },
    { analysisId: 'invalid' },
  ])('rejects invalid single metadata before deciding %j', async (extra) => {
    const response = await request(app.getHttpServer())
      .post(singleUrl)
      .set('Authorization', auth())
      .send({ ...body, ...extra })
      .expect(422);
    expect(bodyOf(response).error.code).toBe('VALIDATION_ERROR');
    expect(decide).not.toHaveBeenCalled();
  });
  it.each([
    [`/api/v1/request-tickets/${id}/spend-decisions`, 6],
    [`/api/v1/spend-batches/${id}/decisions`, 50],
  ] as const)('serializes mismatch results and enforces the confirmation bound on %s', async (url, maximum) => {
    const response = await request(app.getHttpServer())
      .post(url)
      .set('Authorization', auth())
      .send({ ...body, requestIds: [id, second], confirmations: Array(maximum).fill(confirmation) })
      .expect(200);
    expect((bodyOf(response).data as unknown as { results: unknown[] }).results).toEqual(results);
    const invalid = await request(app.getHttpServer())
      .post(url)
      .set('Authorization', auth())
      .send({ ...body, requestIds: [id], confirmations: Array(maximum + 1).fill(confirmation) })
      .expect(422);
    expect(bodyOf(invalid).error.code).toBe('VALIDATION_ERROR');
  });
  it('accepts a whole-batch return with analysisId and no selected IDs', async () => {
    batchDecide.mockResolvedValueOnce([{ requestId: id, outcome: 'RETURNED', reason: null }]);
    await request(app.getHttpServer())
      .post(`/api/v1/spend-batches/${id}/decisions`)
      .set('Authorization', auth())
      .send({ decision: 'RETURN', reason: 'Please clarify', checklist: body.checklist, analysisId: foreign })
      .expect(200);
    expect(batchDecide).toHaveBeenCalledWith(
      expect.anything(),
      id,
      expect.objectContaining({ decision: 'RETURN', analysisId: foreign }),
    );
  });
  it.each([
    ['UT F06-UTCID05: APPROVE with a reason on single spend-approval', singleUrl, { ...body, reason: 'Looks good' }],
    [
      'UT F06-UTCID05: APPROVE with a reason on spend-batches decisions',
      `/api/v1/spend-batches/${id}/decisions`,
      { ...body, requestIds: [id], reason: 'Looks good' },
    ],
  ] as const)('turns away %s with 422', async (_name, url, payload) => {
    const response = await request(app.getHttpServer())
      .post(url)
      .set('Authorization', auth())
      .send(payload)
      .expect(422);
    expect(bodyOf(response).error.code).toBe('VALIDATION_ERROR');
    expect(decide).not.toHaveBeenCalled();
    expect(batchDecide).not.toHaveBeenCalled();
  });
  it('UT F06-UTCID04: turns away REJECT without a reason with 422 VALIDATION_ERROR', async () => {
    decide.mockRejectedValueOnce(new PolicyDecisionReasonRequiredError());
    const response = await request(app.getHttpServer())
      .post(singleUrl)
      .set('Authorization', auth())
      .send({ decision: 'REJECT', checklist: body.checklist })
      .expect(422);
    expect(bodyOf(response).error.code).toBe('VALIDATION_ERROR');
    expect(bodyOf(response).error.details).toEqual({ issues: [{ code: 'custom', path: 'reason' }] });
  });
});
