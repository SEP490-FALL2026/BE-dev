/** The Cost Center is not one of a department the caller heads: a head asks for their own only (budget-lite H3). */
export class BudgetAdjustmentRequestNotHeadError extends Error {
  constructor(readonly costCenterId: string) {
    super('A head asks for an adjustment of the Cost Center of their own department only.');
    this.name = 'BudgetAdjustmentRequestNotHeadError';
  }
}

/** One request waits for each Cost Center and year. */
export class BudgetAdjustmentRequestOpenExistsError extends Error {
  constructor(readonly requestId: string) {
    super('The Cost Center already has a request of the year that waits for Finance.');
    this.name = 'BudgetAdjustmentRequestOpenExistsError';
  }
}
