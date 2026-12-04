import { Injectable } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { ConfirmationChallengeService } from '../confirmation/confirmation-challenge.service';
import type { ConfirmationRefusedError } from './confirmation.errors';
import type {
  ConfirmationOutcome,
  IssueConfirmationInput,
  IssuedConfirmation,
  VerifyConfirmationInput,
} from './confirmation.types';

/**
 * Codes by email that confirm an act (budget-review-v2), for the modules above: the caller owns the purpose, the subject key, the statement
 * and the words of the mail. Both operations run in the caller's transaction and lock the challenge after every lock of the caller.
 */
@Injectable()
export class ConfirmationChallengesApi {
  constructor(private readonly challenges: ConfirmationChallengeService) {}

  /** Sends a new code to the login email of the actor and closes their open codes of the same purpose. Throws RATE_LIMITED or NO_LOGIN_EMAIL. */
  issue(tx: DbTx, input: IssueConfirmationInput): Promise<IssuedConfirmation> {
    return this.challenges.issue(tx, input);
  }

  /**
   * Judges a code, in the transaction of the act it confirms: OK uses it up (a rollback gives it back). WRONG is returned so the caller can
   * commit the attempt — return it out of the transaction, then throw `refusalOf`. Throws every other refusal.
   */
  verify(tx: DbTx, input: VerifyConfirmationInput): Promise<ConfirmationOutcome> {
    return this.challenges.verify(tx, input);
  }

  /** CODE_INVALID while attempts are left, CODE_LOCKED after the last one. */
  refusalOf(outcome: { kind: 'WRONG'; attemptsLeft: number }): ConfirmationRefusedError {
    return this.challenges.refusalOf(outcome);
  }
}
