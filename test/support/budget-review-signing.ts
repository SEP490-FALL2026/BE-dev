import request from 'supertest';
import type {
  ConfirmationFields,
  IssuedConfirmation,
} from '../../src/modules/identity-access/public/confirmation.types';
import type { BudgetHarness } from './budget-harness';
import { confirmationBody, decryptConfirmationCode } from './confirmation-challenge';

/** Asks Finance's code that signs a review period and answers the four fields the signature takes, the statement accepted (budget-review-v2 R4a). */
export async function reviewSigningFields(h: BudgetHarness, periodId: string): Promise<ConfirmationFields> {
  const response = await request(h.server())
    .post(`/api/v1/budget-review-periods/${periodId}/confirmation-challenges`)
    .set(h.as(h.finance))
    .expect(201);
  const issued = h.dataOf<IssuedConfirmation>(response);

  return confirmationBody(issued, await decryptConfirmationCode(h.ctx, issued.challengeId));
}
