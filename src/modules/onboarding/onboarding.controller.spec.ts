import 'reflect-metadata';
import type { z } from 'zod';
import { OnboardingController } from './onboarding.controller';

describe('onboarding checklist response', () => {
  const handler = Object.getOwnPropertyDescriptor(OnboardingController.prototype, 'get')?.value as object;
  const responses = Reflect.getMetadata('swagger/apiResponse', handler) as {
    200: { type: { schema: z.ZodType } };
  };
  const schema = responses[200].type.schema;
  const responseWith = (status: string, reasons: string[]) => ({
    success: true,
    data: { steps: [{ step: 5, key: 'USAGE', status, reasons }] },
    message: 'ONBOARDING.CHECKLIST_FETCHED',
    messageText: null,
  });

  it.each<[string, string[]]>([
    ['DONE', []],
    ['INCOMPLETE', ['NO_USAGE_YET']],
  ])('accepts usage status %s', (status, reasons) => {
    expect(schema.safeParse(responseWith(status, reasons)).success).toBe(true);
  });

  it.each<[string, string[]]>([
    ['NOT_AVAILABLE', ['NOT_BUILT_YET']],
    ['BLOCKED', []],
    ['INCOMPLETE', ['NOT_BUILT_YET']],
  ])('rejects usage status/reasons %s %s', (status, reasons) => {
    expect(schema.safeParse(responseWith(status, reasons)).success).toBe(false);
  });
});
