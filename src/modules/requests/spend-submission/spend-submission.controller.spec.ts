import { SpendSubmissionController } from './spend-submission.controller';

it('documents the monthly-plan 12-month limit for a supplementary file', () => {
  const responses = Reflect.getMetadata(
    'swagger/apiResponse',
    Object.getOwnPropertyDescriptor(SpendSubmissionController.prototype, 'addSupplement')?.value as object,
  ) as {
    409: { description: string };
  };

  expect(responses[409].description).toContain('1 to 12 for a plan bought by the month');
  expect(responses[409].description).toContain('SPEND.SUPPLEMENT_TERM_MONTHS_OUT_OF_RANGE');
});
