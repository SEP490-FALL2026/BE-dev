import { applicationKindOf } from './application-intake.policy';
import { ApplicationIntakeController } from './application-intake.controller';

describe('applicationKindOf (QĐ-111d: Internal comes from the kind of provisioning, nobody is asked)', () => {
  it('makes an application INTERNAL when its plan is granted by hand (K5) and SAAS for every other kind', () => {
    expect(applicationKindOf('K5')).toBe('INTERNAL');
    for (const type of ['K1', 'K2', 'K3', 'K4'] as const) expect(applicationKindOf(type)).toBe('SAAS');
  });
});

it('documents the K1 annual refusal when creating an application with its first plan', () => {
  const responses = Reflect.getMetadata(
    'swagger/apiResponse',
    Object.getOwnPropertyDescriptor(ApplicationIntakeController.prototype, 'create')?.value as object,
  ) as {
    422: { examples: Record<string, unknown> };
  };

  expect(responses[422].examples['PLAN.K1_ANNUAL_NOT_OFFERED']).toMatchObject({
    value: { error: { code: 'PLAN.K1_ANNUAL_NOT_OFFERED' } },
  });
});
