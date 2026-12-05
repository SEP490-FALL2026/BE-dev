import { RequestDraftsController } from './request-drafts.controller';

it('documents the 12-month monthly-plan limit when a saved draft is sent', () => {
  const responses = Reflect.getMetadata(
    'swagger/apiResponse',
    Object.getOwnPropertyDescriptor(RequestDraftsController.prototype, 'submit')?.value as object,
  ) as {
    422: { description: string };
  };

  expect(responses[422].description).toContain('1 to 12 for a plan bought by the month');
  expect(responses[422].description).toContain('TERM_MONTHS_OUT_OF_RANGE');
});
