/** Raised when the requested savings-summary `year` falls outside `2020..currentYear`. */
export class SavingsYearOutOfRangeError extends Error {
  constructor(
    readonly year: number,
    readonly maxYear: number,
  ) {
    super(`year must be between 2020 and ${maxYear}.`);
  }
}
