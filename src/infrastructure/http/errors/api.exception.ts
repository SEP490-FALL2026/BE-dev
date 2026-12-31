import { HttpException, HttpStatus } from '@nestjs/common';
import type { RequestLocaleValue } from '../decorators/request-locale.decorator';

export interface ApiErrorBody {
  code: string;
  message: string;
  details?: Readonly<Record<string, unknown>>;
}

export class ApiException extends HttpException {
  constructor(
    status: HttpStatus,
    body: ApiErrorBody,
    readonly localizedMessage?: Readonly<Record<RequestLocaleValue, string>>,
  ) {
    super(body, status);
  }
}
