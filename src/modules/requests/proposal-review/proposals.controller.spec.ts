import { ProposalsController } from './proposals.controller';

it('documents the monthly-plan 12-month limit and the refusal example for assessment completion', () => {
  const responses = Reflect.getMetadata(
    'swagger/apiResponse',
    Object.getOwnPropertyDescriptor(ProposalsController.prototype, 'completeAssessment')?.value as object,
  ) as {
    422: { description: string; examples: Record<string, { value: unknown }> };
  };

  expect(responses[422].description).toContain('takes 1 to 12 months');
  expect(responses[422].examples['ASSESSMENT.TERM_NOT_FIT_KIND'].value).toMatchObject({
    error: {
      code: 'ASSESSMENT.TERM_NOT_FIT_KIND',
      details: { provisioningType: 'K1', termMonths: 13, maxMonths: 12, reason: 'TERM_MONTHS_OUT_OF_RANGE' },
    },
  });
});
