/**
 * Where every Request of the shared demo v5 stands once a seed applied it in full (`src/cli/seed/fixture/shared-demo-v5/requests*.ts`), read on a real
 * run of 01/12/2026. A Request with two moments stands where its last moment leaves it (R41 refused, R48 to R50 closed by IT). R36, R46 and R47 of
 * SEED-TABLE cannot be seeded (the key of a machine is not asked as a Request; a single Request is never withdrawn after its grant failed).
 */
export const SHARED_DEMO_V5_REQUEST_STATES: Record<string, string> = {
  R01: 'AWAITING_REQUESTER_REVISION',
  R02: 'AWAITING_REQUESTER_REVISION',
  R03: 'AWAITING_REQUESTER_REVISION',
  R04: 'PENDING',
  R05: 'PENDING',
  R06: 'PENDING',
  R07: 'WAITING_CONTROLLED',
  R08: 'WAITING_CONTROLLED',
  R09: 'WAITING_CONTROLLED',
  R10: 'AWAITING_IT_ASSESSMENT',
  R11: 'AWAITING_IT_ASSESSMENT',
  R12: 'IT_REJECTED',
  R13: 'IT_REJECTED',
  R14: 'AWAITING_SPEND_SUBMISSION',
  R15: 'AWAITING_SPEND_SUBMISSION',
  R16: 'AWAITING_SPEND_SUBMISSION',
  R17: 'AWAITING_SPEND_SUBMISSION',
  R18: 'AWAITING_SPEND_SUBMISSION',
  R19: 'AWAITING_SPEND_SUBMISSION',
  R20: 'AWAITING_SPEND_SUBMISSION',
  R21: 'AWAITING_SPEND_DECISION',
  R22: 'AWAITING_SPEND_DECISION',
  R23: 'AWAITING_SPEND_DECISION',
  R24: 'AWAITING_EXECUTION',
  R25: 'AWAITING_EXECUTION',
  R26: 'AWAITING_EXECUTION',
  R27: 'AWAITING_EXECUTION',
  R28: 'AWAITING_EXECUTION',
  R29: 'EXECUTING',
  R30: 'EXECUTING',
  R31: 'COMPLETED',
  R32: 'COMPLETED',
  R33: 'COMPLETED',
  R34: 'COMPLETED',
  R35: 'COMPLETED',
  R37: 'COMPLETED',
  R38: 'COMPLETED',
  R39: 'COMPLETED',
  R40: 'REJECTED',
  R41: 'REJECTED',
  R42: 'WITHDRAWN',
  R43: 'WITHDRAWN',
  R44: 'FAILED',
  R45: 'FAILED',
  R48: 'CANCELLED',
  R49: 'CANCELLED',
  R50: 'CANCELLED',
  // ENG6 leaves suddenly (MF-2) and ITO1 transfers today (MF-3): R51 is complete, R53 was closed by the system when the transfer took effect. R52 is not here: see below.
  R51: 'COMPLETED',
  R53: 'CANCELLED',
  R54: 'COMPLETED',
  R55: 'COMPLETED',
  R56: 'COMPLETED',
  R57: 'COMPLETED',
  G01: 'COMPLETED',
  G02: 'AWAITING_SPEND_SUBMISSION',
  G03: 'AWAITING_SPEND_DECISION',
};

/**
 * R52 (ENG6·Slack) waits for IT until the sweep of the block moment closes it (`SYSTEM_BENEFICIARY_LEFT`, at most an hour after the API starts, 5 minutes on
 * its first sweep): a test or a demo may read it in either state, and a rerun must call both the same (`closedBySystem`).
 */
export const R52_STATES: readonly string[] = ['AWAITING_EXECUTION', 'CANCELLED'];

/** The states read from the database equal the table above, R52 being in one of its two states. */
export function requestStatesWithoutR52(read: Record<string, string>): {
  rest: Record<string, string>;
  r52: string | undefined;
} {
  const { R52: r52, ...rest } = read;

  return { rest, r52 };
}
