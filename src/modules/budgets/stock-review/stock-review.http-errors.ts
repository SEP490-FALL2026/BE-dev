import { HttpStatus } from '@nestjs/common';
import { ApiException } from '../../../infrastructure/http/errors/api.exception';
import { StockReviewMonthNotEndedError } from './stock-review.errors';

/** Maps the errors of the stock review to their HTTP answers. */
export function toStockReviewApiException(error: unknown): unknown {
  if (error instanceof StockReviewMonthNotEndedError) {
    return new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, {
      code: 'VALIDATION_ERROR',
      message: error.message,
      details: { field: 'month' },
    });
  }

  return error;
}
