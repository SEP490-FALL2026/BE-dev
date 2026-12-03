/** No stock idle task has this id. */
export class StockIdleTaskNotFoundError extends Error {
  constructor() {
    super('The stock task does not exist.');
    this.name = 'StockIdleTaskNotFoundError';
  }
}

/** Only the person the task is given to records its outcome. */
export class StockIdleTaskNotAssigneeError extends Error {
  constructor() {
    super('Only the person the task is given to records its outcome.');
    this.name = 'StockIdleTaskNotAssigneeError';
  }
}

/** The outcome of the task is recorded already. */
export class StockIdleTaskAlreadyDoneError extends Error {
  constructor() {
    super('The outcome of the task is recorded already.');
    this.name = 'StockIdleTaskAlreadyDoneError';
  }
}
