import { lineNeedDecisionBodySchema, lineSpendDecisionBodySchema } from '../group-request/group-decision.dto';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { GroupLinesController } from './group-lines.controller';
import { PolicyCrossCheckUnconfirmedError } from '../policy-cross-check/policy-cross-check.errors';

const id = '11111111-1111-4111-8111-111111111111';
const employeeId = '22222222-2222-4222-8222-222222222222';
const actor = { employeeId: 'head' } as AuthenticatedPrincipal;
const body = {
  lines: [{ employeeId, decision: 'APPROVE' as const }],
  checklist: { policyVersionId: id, answers: [] },
  confirmations: [{ employeeId, questionCode: '1.2-08' }],
  analysisId: id,
};

describe('group decision HTTP evidence boundaries', () => {
  it.each(['need', 'spend'] as const)(
    'forwards group metadata and maps %s conflicts with employeeId only',
    async (kind) => {
      const questionCode = kind === 'need' ? '1.2-08' : '1.7-08';
      const input = { ...body, confirmations: [{ employeeId, questionCode }] };
      const decide = jest.fn().mockRejectedValue(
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
      const service = { decide };
      const controller = new GroupLinesController(
        {} as never,
        service as never,
        service as never,
        {} as never,
        {} as never,
        {} as never,
      );
      const result =
        kind === 'need' ? controller.decideNeed(actor, { id }, input) : controller.decideSpend(actor, { id }, input);
      await expect(result).rejects.toMatchObject({
        status: 422,
        response: {
          code: 'POLICY.CROSS_CHECK_UNCONFIRMED',
          details: {
            mismatches: [
              { requestId: id, employeeId, questionCode, factCode: 'SAME_GROUP_HELD', heldPlanName: 'Editor Pro' },
            ],
          },
        },
      });
      expect(decide).toHaveBeenCalledWith(actor, id, input);
    },
  );
});

describe('group decision input bounds', () => {
  const id = '11111111-1111-4111-8111-111111111111';
  const confirmation = { employeeId: id, questionCode: '1.2-08', note: 'Both needed' };
  const body = { lines: [{ employeeId: id, decision: 'APPROVE' }], checklist: { policyVersionId: id, answers: [] } };

  describe.each([
    ['need', lineNeedDecisionBodySchema],
    ['spend', lineSpendDecisionBodySchema],
  ] as const)('group %s confirmation boundary', (_step, schema) => {
    it('accepts optional analysisId and up to 100 person confirmations', () => {
      expect(schema.safeParse(body).success).toBe(true);
      expect(schema.safeParse({ ...body, analysisId: id, confirmations: Array(100).fill(confirmation) }).success).toBe(
        true,
      );
    });
    it.each([
      { confirmations: Array(101).fill(confirmation) },
      { confirmations: [{ ...confirmation, employeeId: 'invalid' }] },
      { confirmations: [{ ...confirmation, questionCode: 'x'.repeat(31) }] },
      { confirmations: [{ ...confirmation, note: '' }] },
      { confirmations: [{ ...confirmation, note: 'x'.repeat(501) }] },
      { confirmations: [{ ...confirmation, requestId: id }] },
      { analysisId: 'invalid' },
    ])('refuses invalid metadata %j', (extra) => {
      expect(schema.safeParse({ ...body, ...extra }).success).toBe(false);
    });
    it('still refuses duplicate people and a partial group return', () => {
      expect(schema.safeParse({ ...body, lines: [body.lines[0], body.lines[0]] }).success).toBe(false);
      expect(
        schema.safeParse({
          ...body,
          lines: [
            body.lines[0],
            { employeeId: '22222222-2222-4222-8222-222222222222', decision: 'RETURN', reason: 'Clarify' },
          ],
        }).success,
      ).toBe(false);
    });
  });
});

it.each(['decideNeed', 'decideSpend'] as const)(
  'publishes short placeholders in the group %s error example',
  (method) => {
    const responses = Reflect.getMetadata(
      'swagger/apiResponse',
      Object.getOwnPropertyDescriptor(GroupLinesController.prototype, method)?.value as object,
    ) as {
      422: { examples: Record<string, { value: unknown }> };
    };
    const example = responses[422].examples['POLICY.CROSS_CHECK_UNCONFIRMED'].value;
    const text = JSON.stringify(example).replace(/\b[A-Z][A-Z0-9_]*(?:\.[A-Z0-9_]+)*\b/g, '');
    expect(text).not.toMatch(/[A-Za-z0-9_-]{32,}/);
    expect(example).toHaveProperty('error.details.mismatches');
  },
);
