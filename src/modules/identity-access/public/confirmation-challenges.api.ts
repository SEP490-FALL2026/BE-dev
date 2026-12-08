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
 * Codes by email that confirm an act, for the modules above: the caller owns the purpose, the subject key, the statement
 * and the words of the mail. Call `settle` in `finally` outside the transaction runner after `verify` returns `OK`.
 */
@Injectable()
export class ConfirmationChallengesApi {
  constructor(private readonly challenges: ConfirmationChallengeService) {}

  /**
   * Issues a confirmation code for `input` and queues its email inside `tx`.
   * Throws `ConfirmationRefusedError` (`RATE_LIMITED` or `NO_LOGIN_EMAIL`) on refusal, or a 503
   * `ServiceUnavailableException` when the backing confirmation code store is unreachable.
   */
  issue(tx: DbTx, input: IssueConfirmationInput): Promise<IssuedConfirmation> {
    return this.challenges.issue(tx, input);
  }

  /**
   * Verifies a submitted confirmation code inside `tx`.
   * Returns `OK` (with `settleToken`) after recording consumption in `tx`; `WRONG` is **returned** rather than
   * thrown so the caller commits the recorded wrong attempt first and then throws `refusalOf(outcome)`.
   */
  verify(tx: DbTx, input: VerifyConfirmationInput): Promise<ConfirmationOutcome> {
    return this.challenges.verify(tx, input);
  }

  /**
   * Finalises or rolls back the store reservation after `verify` returned `OK`.
   * Must be called in `finally` outside `runner.run`; pass `committed: true` only when the transaction succeeded.
   */
  settle(challengeId: string, settleToken: string, committed: boolean): Promise<void> {
    return this.challenges.settle(challengeId, settleToken, committed);
  }

  /**
   * Checks inside `tx` whether `challengeId` has already been consumed for the given `purpose` and `subjectKey`.
   */
  wasUsed(tx: DbTx, challengeId: string, purpose: string, subjectKey: string): Promise<boolean> {
    return this.challenges.wasUsed(tx, challengeId, purpose, subjectKey);
  }

  refusalOf(outcome: { kind: 'WRONG'; attemptsLeft: number }): ConfirmationRefusedError {
    return this.challenges.refusalOf(outcome);
  }
}
