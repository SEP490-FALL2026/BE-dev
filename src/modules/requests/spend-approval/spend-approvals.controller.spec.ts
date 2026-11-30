import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { SpendApprovalsController } from './spend-approvals.controller';
import { PolicyCrossCheckUnconfirmedError } from '../policy-cross-check/policy-cross-check.errors';
import {
  batchDecisionBodySchema,
  BatchDecisionResponseDto,
  spendDecisionBodySchema,
} from '../spend-approval-view/spend-approval.dto';

const actor = { employeeId: 'approver' } as AuthenticatedPrincipal;
const id = '11111111-1111-4111-8111-111111111111';
const confirmation = { requestId: id, questionCode: '1.7-08', note: 'Both needed' };
const body = {
  decision: 'APPROVE' as const,
  checklist: { policyVersionId: id, answers: [] },
  confirmations: [confirmation],
  analysisId: id,
};

describe('single spend decision HTTP boundary', () => {
  it.each([
    ['APPROVE', 'ENFORCE'],
    ['REJECT', 'SKIP'],
    ['RETURN', 'SKIP'],
  ] as const)('passes explicit %s mode %s', async (decision, mode) => {
    const decide = jest.fn().mockRejectedValue(new Error('stop before presentation'));
    const controller = new SpendApprovalsController({} as never, {} as never, { decide } as never, {} as never);
    const input = { ...body, decision };
    await expect(controller.decide(actor, { id }, input)).rejects.toThrow('stop before presentation');
    expect(decide).toHaveBeenCalledWith(actor, id, input, undefined, { mode, confirmations: [confirmation] });
  });
  it('maps an unconfirmed conflict to 422 with only wire evidence', async () => {
    const decide = jest.fn().mockRejectedValue(
      new PolicyCrossCheckUnconfirmedError([
        {
          requestId: id,
          lineEmployeeId: null,
          questionCode: '1.7-08',
          answer: 'YES',
          systemResult: 'FAIL',
          factCode: 'SAME_GROUP_HELD',
          heldPlanName: 'Editor Pro',
        },
      ]),
    );
    const controller = new SpendApprovalsController({} as never, {} as never, { decide } as never, {} as never);
    await expect(controller.decide(actor, { id }, body)).rejects.toMatchObject({
      status: 422,
      response: {
        code: 'POLICY.CROSS_CHECK_UNCONFIRMED',
        details: {
          mismatches: [
            { requestId: id, questionCode: '1.7-08', factCode: 'SAME_GROUP_HELD', heldPlanName: 'Editor Pro' },
          ],
        },
      },
    });
  });
});

describe('spend confirmation wire bounds', () => {
  it('accepts one single confirmation, fifty batch confirmations, and an analysis reference', () => {
    expect(spendDecisionBodySchema.safeParse(body).success).toBe(true);
    expect(
      batchDecisionBodySchema.safeParse({ ...body, requestIds: [id], confirmations: Array(50).fill(confirmation) })
        .success,
    ).toBe(true);
  });
  it.each([
    { confirmations: [confirmation, confirmation] },
    { confirmations: [{ ...confirmation, note: '' }] },
    { confirmations: [{ ...confirmation, note: 'x'.repeat(501) }] },
    { confirmations: [{ ...confirmation, questionCode: 'x'.repeat(31) }] },
    { analysisId: 'invalid' },
  ])('rejects malformed or excessive single metadata %j', (extra) => {
    expect(spendDecisionBodySchema.safeParse({ ...body, ...extra }).success).toBe(false);
  });
  it('rejects fifty-one batch confirmations and still rejects a partial-batch return', () => {
    expect(
      batchDecisionBodySchema.safeParse({ ...body, requestIds: [id], confirmations: Array(51).fill(confirmation) })
        .success,
    ).toBe(false);
    expect(
      batchDecisionBodySchema.safeParse({ ...body, decision: 'RETURN', reason: 'Please clarify', requestIds: [id] })
        .success,
    ).toBe(false);
  });
  it('accepts bounded batch mismatch evidence and refuses internal checklist answers', () => {
    const evidence = { questionCode: '1.7-08', factCode: 'SAME_GROUP_HELD', heldPlanName: 'Editor Pro' };
    const response = {
      success: true,
      message: 'SPEND_BATCH.DECIDED',
      messageText: null,
      data: {
        results: [{ requestId: id, outcome: 'SKIPPED', reason: 'CROSS_CHECK_UNCONFIRMED', mismatches: [evidence] }],
      },
    };
    expect(BatchDecisionResponseDto.schema.safeParse(response).success).toBe(true);
    expect(
      BatchDecisionResponseDto.schema.safeParse({
        ...response,
        data: { results: [{ ...response.data.results[0], mismatches: [{ ...evidence, answer: 'YES' }] }] },
      }).success,
    ).toBe(false);
  });
});

it('publishes short placeholders in the single spend error example', () => {
  const responses = Reflect.getMetadata(
    'swagger/apiResponse',
    Object.getOwnPropertyDescriptor(SpendApprovalsController.prototype, 'decide')?.value as object,
  ) as {
    422: { examples: Record<string, { value: unknown }> };
  };
  const example = responses[422].examples['POLICY.CROSS_CHECK_UNCONFIRMED'].value;
  const text = JSON.stringify(example).replace(/\b[A-Z][A-Z0-9_]*(?:\.[A-Z0-9_]+)*\b/g, '');
  expect(text).not.toMatch(/[A-Za-z0-9_-]{32,}/);
  expect(example).toHaveProperty('error.details.mismatches');
});
