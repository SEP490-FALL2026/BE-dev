import { RenewalRequestsController } from './renewal-requests.controller';
import { renewalSubmitSchema } from './renewal-request.dto';

describe('K1 renewal months', () => {
  it('accepts twelve extension months and still rejects conflicting duration forms', () => {
    const body = {
      assignmentId: '00000000-0000-4000-8000-000000000001',
      businessReason: 'Continue the project',
      extensionMonths: 12,
    };

    expect(renewalSubmitSchema.safeParse(body).success).toBe(true);
    expect(
      renewalSubmitSchema.safeParse({ assignmentId: body.assignmentId, businessReason: body.businessReason }).success,
    ).toBe(true);
    expect(renewalSubmitSchema.safeParse({ ...body, longTerm: true }).success).toBe(false);
    expect(renewalSubmitSchema.safeParse({ ...body, longTerm: false }).success).toBe(false);
  });

  it('publishes the current monthly-plan limit on renewal refusals', () => {
    const responses = Reflect.getMetadata(
      'swagger/apiResponse',
      Object.getOwnPropertyDescriptor(RenewalRequestsController.prototype, 'submit')?.value as object,
    ) as {
      422: { description: string };
    };

    expect(responses[422].description).toContain('1 to 12 for a plan bought by the month');
  });
});
