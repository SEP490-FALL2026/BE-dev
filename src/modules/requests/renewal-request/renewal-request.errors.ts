import type { RenewableProblem, RenewalSenderRefusal } from './renewal-request.policy';

export type RenewalRefusal =
  | RenewalSenderRefusal
  /** The seat named does not exist. */
  | 'ASSIGNMENT_NOT_FOUND'
  | 'ASSIGNMENT_NOT_RENEWABLE'
  /** The seat already has a request for its renewal that waits for its decision. */
  | 'ALREADY_REQUESTED'
  /** The seat chain already has an open plan-switch request replacing it (SPEC §3.5, AC-10). */
  | 'SWITCH_PENDING';

/** The window of the renewal is not open yet (`BR-MF1-08a`): it opens `windowDays` days before the approved end, on `opensOn`. */
export class RenewalWindowNotOpenError extends Error {
  constructor(
    readonly opensOn: string,
    readonly windowDays: number,
  ) {
    super('The renewal can be sent only from the day its window opens.');
    this.name = 'RenewalWindowNotOpenError';
  }
}

/** The renewal cannot be asked for as sent: the reason says why (`US-05-14`). */
export class RenewalRequestRefusedError extends Error {
  constructor(
    readonly reason: RenewalRefusal,
    /** Why the seat cannot be renewed, for `ASSIGNMENT_NOT_RENEWABLE`. */
    readonly problem: RenewableProblem | null = null,
    /** The request that already waits for its decision, for `ALREADY_REQUESTED`. */
    readonly blockingRequestId: string | null = null,
  ) {
    super(`The renewal is refused: ${reason}.`);
    this.name = 'RenewalRequestRefusedError';
  }
}
