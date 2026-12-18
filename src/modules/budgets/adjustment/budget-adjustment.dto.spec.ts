import { createAdjustmentBodySchema, transferBodySchema } from './budget-adjustment.dto';

const body = {
  year: 2027,
  amount: { amount: '1000000' },
  reason: 'Answer the department request',
  adjustmentRequestId: 'dc5794cf-bbb5-462f-9f38-1889f01f362b',
};
const confirmation = {
  challengeId: '34c271cb-522b-41fc-a862-86f3af62716d',
  code: '000000',
  statementVersion: 'BT-EXEC-1',
  statementAccepted: true,
};

it.each([
  ['FROM_SHARED_POOL', true],
  ['TO_SHARED_POOL', false],
] as const)('VD-56 enforces the same request id restriction on both transfer endpoints for %s', (kind, allowed) => {
  expect(transferBodySchema.safeParse({ ...body, kind }).success).toBe(allowed);
  expect(createAdjustmentBodySchema.safeParse({ ...body, kind, ...confirmation }).success).toBe(allowed);
});
