/** The Cost Center is not one of a department the caller heads: a head asks for their own only (budget-review-v2 R2). */
export class BudgetAdjustmentRequestNotHeadError extends Error {
  constructor(readonly costCenterId: string) {
    super('A head proposes a transfer for the Cost Center of their own department only.');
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

/** Local BM-10 problem shape so adjustment-request never imports proposal/form internals (SPEC §3). */
export interface AdjustmentRequestFormProblem {
  kind: string;
  row: number | null;
  column: string | null;
  expected: string | null;
  actual: string | null;
}

/** The BM-10 workbook of an ASK request has validation problems or does not match the requested amount (SPEC §4.6). */
export class BudgetAdjustmentRequestFormInvalidError extends Error {
  constructor(readonly details: { problems: readonly AdjustmentRequestFormProblem[]; truncated: boolean }) {
    super('The BM-10 file does not match the form or the amount asked for.');
    this.name = 'BudgetAdjustmentRequestFormInvalidError';
  }
}
