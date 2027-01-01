import { Inject, Injectable } from '@nestjs/common';
import {
  CONFIRMATION_CODE_STORE,
  type ConfirmationCodeStore,
} from '../../../infrastructure/confirmation-code/confirmation-code-store.port';
import { PURCHASE_INVOICE_SIGN_PURPOSE } from '../purchase-invoice/signing/signing-code.policy';
import { CURRENT_SIGNING_STATEMENT_VERSION } from '../purchase-invoice/signing/signing-statement.policy';

/** Seed-only facade to resolve a signing challenge's outbox row id and expose the signing binding constants. */
@Injectable()
export class LocalDemoSigningChallengeApi {
  constructor(@Inject(CONFIRMATION_CODE_STORE) private readonly store: ConfirmationCodeStore) {}

  findOutboxId(challengeId: string): Promise<string | null> {
    return this.store.findOutboxId(challengeId);
  }

  bindingOf(invoiceId: string): { purpose: string; subjectKey: string; statementVersion: string } {
    return {
      purpose: PURCHASE_INVOICE_SIGN_PURPOSE,
      subjectKey: invoiceId,
      statementVersion: CURRENT_SIGNING_STATEMENT_VERSION,
    };
  }
}
