import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { PolicyCrossCheckUnconfirmedError } from '../policy-cross-check/policy-cross-check.errors';
import { NeedDecisionController } from './need-decision.controller';
import { needDecisionBodySchema } from '../access-request/access-request.dto';
import { ticketDecideBodySchema, ticketNeedResultSchema } from '../request-ticket/request-ticket.dto';

const actor = { employeeId: 'head' } as AuthenticatedPrincipal;
const body = {
  decision: 'APPROVE' as const,
  checklist: { policyVersionId: 'policy', answers: [] },
  analysisId: 'analysis',
  confirmations: [{ requestId: 'request', questionCode: '1.2-08', note: 'Project needs both' }],
};

describe('need decision cross-check HTTP boundary', () => {
  it('passes explicit enforcement, confirmations and the analysis reference to the locked decision', async () => {
    const decide = jest.fn().mockRejectedValue(new Error('stop before presentation'));
    const controller = new NeedDecisionController({ decide } as never, {} as never);
    await expect(controller.decide(actor, { id: 'request' }, body)).rejects.toThrow('stop before presentation');
    expect(decide).toHaveBeenCalledWith(
      actor,
      'request',
      {
        decision: 'APPROVE',
        reason: undefined,
        checklist: body.checklist,
        analysisId: 'analysis',
      },
      undefined,
      { mode: 'ENFORCE', confirmations: body.confirmations },
    );
  });

  it('maps a mismatch to 422 and exposes evidence without internal answers', async () => {
    const decide = jest.fn().mockRejectedValue(
      new PolicyCrossCheckUnconfirmedError([
        {
          requestId: 'request',
          lineEmployeeId: null,
          questionCode: '1.2-08',
          answer: 'YES',
          systemResult: 'FAIL',
          factCode: 'SAME_GROUP_HELD',
          heldPlanName: 'Editor Pro',
          groupName: 'Design',
        },
      ]),
    );
    const controller = new NeedDecisionController({ decide } as never, {} as never);
    await expect(controller.decide(actor, { id: 'request' }, body)).rejects.toMatchObject({
      status: 422,
      response: {
        code: 'POLICY.CROSS_CHECK_UNCONFIRMED',
        details: {
          mismatches: [
            {
              requestId: 'request',
              questionCode: '1.2-08',
              factCode: 'SAME_GROUP_HELD',
              heldPlanName: 'Editor Pro',
              groupName: 'Design',
            },
          ],
        },
      },
    });
  });
});

describe('cross-check request and result bounds', () => {
  const id = '11111111-1111-4111-8111-111111111111';
  const confirmation = { requestId: id, questionCode: '1.2-08', note: 'x'.repeat(500) };
  const input = { decision: 'APPROVE', checklist: { policyVersionId: id, answers: [] }, analysisId: id };
  it('accepts one single confirmation, six ticket confirmations and a 500 character note', () => {
    expect(needDecisionBodySchema.safeParse({ ...input, confirmations: [confirmation] }).success).toBe(true);
    expect(
      ticketDecideBodySchema.safeParse({ ...input, requestIds: [id], confirmations: Array(6).fill(confirmation) })
        .success,
    ).toBe(true);
  });
  it.each([
    { confirmations: [confirmation, confirmation] },
    { confirmations: [{ ...confirmation, note: '' }] },
    { confirmations: [{ ...confirmation, note: 'x'.repeat(501) }] },
    { confirmations: [{ ...confirmation, questionCode: 'x'.repeat(31) }] },
    { confirmations: [{ ...confirmation, requestId: 'foreign-invalid' }] },
    { analysisId: 'invalid' },
  ])('rejects malformed or excessive single confirmations: %j', (extra) => {
    expect(needDecisionBodySchema.safeParse({ ...input, ...extra }).success).toBe(false);
  });
  it('rejects seven ticket confirmations and internal evidence fields', () => {
    expect(
      ticketDecideBodySchema.safeParse({ ...input, requestIds: [id], confirmations: Array(7).fill(confirmation) })
        .success,
    ).toBe(false);
    expect(
      ticketNeedResultSchema.safeParse({
        requestId: id,
        outcome: 'SKIPPED',
        reason: 'CROSS_CHECK_UNCONFIRMED',
        mismatches: [{ questionCode: '1.2-08', factCode: 'SAME_GROUP_HELD', answer: 'YES' }],
      }).success,
    ).toBe(false);
  });
});
