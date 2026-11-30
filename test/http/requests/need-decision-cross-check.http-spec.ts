import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { NeedDecisionService } from '../../../src/modules/requests/need-decision/need-decision.service';
import { TicketNeedDecisionService } from '../../../src/modules/requests/need-decision/ticket-need-decision.service';
import { PolicyCrossCheckUnconfirmedError } from '../../../src/modules/requests/policy-cross-check/policy-cross-check.errors';
import { bodyOf } from '../../support/api-body';
import { bearer, createHttpContractApp, principal } from '../../support/http-contract-app';

const id = '11111111-1111-4111-8111-111111111111';
const body = { decision: 'APPROVE', checklist: { policyVersionId: id, answers: [] } };
const confirmation = { requestId: id, questionCode: '1.2-08', note: 'Both editors needed' };
const evidence = {
  questionCode: '1.2-08',
  factCode: 'SAME_GROUP_HELD',
  heldPlanName: 'Editor Pro',
  groupName: 'Design',
};

describe('W5a need cross-check HTTP contract (no database)', () => {
  let app: INestApplication<App>;
  const decide = jest.fn();
  const ticketDecide = jest.fn();
  beforeAll(async () => {
    app = await createHttpContractApp({
      overrides: [
        { token: NeedDecisionService, useValue: { decide } },
        { token: TicketNeedDecisionService, useValue: { decide: ticketDecide } },
      ],
    });
  });
  afterAll(() => app?.close());
  beforeEach(() => {
    decide.mockReset();
    decide.mockRejectedValue(
      new PolicyCrossCheckUnconfirmedError([
        {
          ...evidence,
          requestId: id,
          lineEmployeeId: null,
          answer: 'YES',
          systemResult: 'FAIL',
          factCode: 'SAME_GROUP_HELD',
        },
      ]),
    );
    ticketDecide
      .mockReset()
      .mockResolvedValue([
        { requestId: id, outcome: 'SKIPPED', reason: 'CROSS_CHECK_UNCONFIRMED', mismatches: [evidence] },
      ]);
  });
  const auth = () => bearer(principal(['MANAGER']));

  it.each(['web', 'mobile'])('returns the same 422 evidence on %s', async (channel) => {
    const response = await request(app.getHttpServer())
      .post(`/api/v1/access-requests/${id}/need-decision`)
      .set('Authorization', auth())
      .set('X-Client-Platform', channel)
      .set('Accept-Language', 'en')
      .send({ ...body, confirmations: [confirmation], analysisId: id })
      .expect(422);
    const { requestId, ...error } = bodyOf(response).error;
    expect(requestId).toMatch(/\S/);
    expect(error).toEqual({
      code: 'POLICY.CROSS_CHECK_UNCONFIRMED',
      message: 'Cross-check mismatches must be confirmed before approval.',
      details: { mismatches: [{ requestId: id, ...evidence }] },
    });
    expect(decide).toHaveBeenCalledWith(expect.anything(), id, expect.objectContaining({ analysisId: id }), undefined, {
      mode: 'ENFORCE',
      confirmations: [confirmation],
    });
  });

  it.each([
    { confirmations: [confirmation, confirmation] },
    { confirmations: [{ ...confirmation, note: '' }] },
    { confirmations: [{ ...confirmation, note: 'x'.repeat(501) }] },
    { confirmations: [{ ...confirmation, questionCode: 'x'.repeat(31) }] },
    { analysisId: 'invalid' },
  ])('validates confirmations before the service: %j', async (extra) => {
    const response = await request(app.getHttpServer())
      .post(`/api/v1/access-requests/${id}/need-decision`)
      .set('Authorization', auth())
      .send({ ...body, ...extra })
      .expect(422);
    expect(bodyOf(response).error.code).toBe('VALIDATION_ERROR');
    expect(decide).not.toHaveBeenCalled();
  });

  it('serializes nested ticket mismatch evidence and both new reasons', async () => {
    const pendingId = '22222222-2222-4222-8222-222222222222';
    ticketDecide.mockResolvedValueOnce([
      { requestId: id, outcome: 'SKIPPED', reason: 'CROSS_CHECK_UNCONFIRMED', mismatches: [evidence] },
      { requestId: pendingId, outcome: 'SKIPPED', reason: 'CROSS_CHECK_PENDING' },
    ]);
    const response = await request(app.getHttpServer())
      .post(`/api/v1/request-tickets/${id}/need-decisions`)
      .set('Authorization', auth())
      .send({ ...body, requestIds: [id, pendingId], confirmations: [confirmation], analysisId: id })
      .expect(200);
    expect((bodyOf(response).data as unknown as { results: unknown[] }).results).toEqual([
      { requestId: id, outcome: 'SKIPPED', reason: 'CROSS_CHECK_UNCONFIRMED', mismatches: [evidence] },
      { requestId: pendingId, outcome: 'SKIPPED', reason: 'CROSS_CHECK_PENDING' },
    ]);
  });
});
