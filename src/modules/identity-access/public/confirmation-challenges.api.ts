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

  issue(tx: DbTx, input: IssueConfirmationInput): Promise<IssuedConfirmation> {
    return this.challenges.issue(tx, input);
  }

  verify(tx: DbTx, input: VerifyConfirmationInput): Promise<ConfirmationOutcome> {
    return this.challenges.verify(tx, input);
  }

  settle(challengeId: string, settleToken: string, committed: boolean): Promise<void> {
    return this.challenges.settle(challengeId, settleToken, committed);
  }

  wasUsed(tx: DbTx, challengeId: string, purpose: string, subjectKey: string): Promise<boolean> {
    return this.challenges.wasUsed(tx, challengeId, purpose, subjectKey);
  }

  refusalOf(outcome: { kind: 'WRONG'; attemptsLeft: number }): ConfirmationRefusedError {
    return this.challenges.refusalOf(outcome);
  }
}
