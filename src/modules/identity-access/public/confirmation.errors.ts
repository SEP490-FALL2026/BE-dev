import type { ConfirmationRefusal } from './confirmation.types';

/** A code cannot be sent, or does not confirm the act (budget-review-v2): `reason` says why. */
export class ConfirmationRefusedError extends Error {
  constructor(
    readonly reason: ConfirmationRefusal,
    readonly details?: { attemptsLeft?: number; retryAfterSeconds?: number; currentVersion?: string },
  ) {
    super(`The confirmation was refused: ${reason}.`);
    this.name = 'ConfirmationRefusedError';
  }
}
