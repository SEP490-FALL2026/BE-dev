import { HttpStatus } from '@nestjs/common';
import { ApiException } from '../../../infrastructure/http/errors/api.exception';
import { errorExampleOf } from '../../../infrastructure/http/openapi-error-examples';
import {
  StockIdleTaskAlreadyDoneError,
  StockIdleTaskNotAssigneeError,
  StockIdleTaskNotFoundError,
} from './stock-idle-task.errors';

const refuse = (status: HttpStatus, code: string, message: string): ApiException =>
  new ApiException(status, { code, message });

/** Maps the errors of the stock task routes to their HTTP answers. */
export function toStockIdleTaskApiException(error: unknown): unknown {
  if (error instanceof StockIdleTaskNotFoundError) {
    return refuse(HttpStatus.NOT_FOUND, 'STOCK_IDLE_TASK.NOT_FOUND', error.message);
  }
  if (error instanceof StockIdleTaskNotAssigneeError) {
    return refuse(HttpStatus.FORBIDDEN, 'STOCK_IDLE_TASK.NOT_ASSIGNEE', error.message);
  }
  if (error instanceof StockIdleTaskAlreadyDoneError) {
    return refuse(HttpStatus.CONFLICT, 'STOCK_IDLE_TASK.ALREADY_DONE', error.message);
  }

  return error;
}

const example = (error: Error) => errorExampleOf(toStockIdleTaskApiException(error));

/** The answers above as OpenAPI examples, each produced by the mapper that gives it at runtime. */
export const STOCK_IDLE_TASK_ERROR_EXAMPLES = {
  NOT_FOUND: example(new StockIdleTaskNotFoundError()),
  NOT_ASSIGNEE: example(new StockIdleTaskNotAssigneeError()),
  ALREADY_DONE: example(new StockIdleTaskAlreadyDoneError()),
} as const;
