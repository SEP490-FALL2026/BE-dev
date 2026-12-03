/** The month asked for has not ended: the stock of a month is only reviewed once it is over. */
export class StockReviewMonthNotEndedError extends Error {
  constructor() {
    super('The month has not ended yet.');
    this.name = 'StockReviewMonthNotEndedError';
  }
}
