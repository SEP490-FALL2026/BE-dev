/* The refusals of the AI summary of a queue. Each maps to one stable code and one HTTP status in the HTTP layer. */

/** `AI.NO_ASSIGNED_STEPS`: no step waits for the person; the model was not called (AC-9). */
export class NoAssignedStepsError extends Error {
  constructor() {
    super('No approval step waits for this person.');
    this.name = 'NoAssignedStepsError';
  }
}

/** `AI.SOURCE_STALE`: the queue the person sees is not the queue now; they read it again before asking. */
export class SummarySourceStaleError extends Error {
  constructor() {
    super('The queue changed since it was read.');
    this.name = 'SummarySourceStaleError';
  }
}

/** `AI.NOT_FOUND`: no such summary, or it is somebody else's. */
export class SummaryNotFoundError extends Error {
  constructor() {
    super('No such summary.');
    this.name = 'SummaryNotFoundError';
  }
}
