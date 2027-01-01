import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Inject, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';
import { ZodSerializationException } from 'nestjs-zod';
import { RequestContextService } from '../../observability/request-context.service';
import { describeForOperator } from '../../observability/operator-error';
import { resolveRequestId } from '../../observability/request-id';
import {
  appendVaryHeader,
  localeFromAcceptLanguage,
  type RequestLocaleValue,
} from '../decorators/request-locale.decorator';
import { ERROR_CODE_PATTERN, type ErrorEnvelope } from '../dto/error-envelope.dto';
import { ApiException } from '../errors/api.exception';
import { toUnavailableApiException } from '../errors/service-unavailable';
import { USER_MESSAGES, type UserMessages } from '../user-messages.port';
import { fallbackErrorFor } from './fallback-error';
import { fromRequestParserError } from './request-parser-errors';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  constructor(
    private readonly requestContext: RequestContextService,
    @Inject(USER_MESSAGES) private readonly userMessages: UserMessages,
  ) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    const rawLocale = request.headers?.['accept-language'];
    const locale = localeFromAcceptLanguage(typeof rawLocale === 'string' ? rawLocale : undefined);
    // Fallback for a failure raised before RequestIdMiddleware ran. It has no access to the
    // proxy configuration, so it never believes the inbound header.
    const requestId =
      this.requestContext.getRequestId() ?? resolveRequestId(request.header('x-request-id'), { trustInbound: false });
    // A refusal of a request parser (body too large, a multipart form that breaks its limits) is the client's error.
    // A database or object-storage outage that no mapper of the route caught is a 503, not a 500.
    const handled = fromRequestParserError(exception) ?? this.unavailableOrSelf(exception, requestId);
    const status = handled instanceof HttpException ? handled.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const body = this.createEnvelope(handled, status, requestId, locale);

    // A client that left (request.aborted) has no socket to answer on: classify, but never write to it.
    if (this.clientIsGone(response)) return;
    appendVaryHeader(response, 'Accept-Language');
    const retryAfter = body.error.details?.retryAfterSeconds;
    if (
      status === Number(HttpStatus.TOO_MANY_REQUESTS) &&
      typeof retryAfter === 'number' &&
      Number.isSafeInteger(retryAfter) &&
      retryAfter > 0
    ) {
      response.setHeader('Retry-After', String(retryAfter));
    }
    response.setHeader('x-request-id', requestId).setHeader('Content-Language', locale).status(status).json(body);
  }

  /** The 503 of a dependency outage, or the exception itself. The cause is logged here: an ApiException is not logged again. */
  private unavailableOrSelf(exception: unknown, requestId: string): unknown {
    const unavailable = toUnavailableApiException(exception);
    if (unavailable === undefined) return exception;

    this.logger.warn(
      `[requestId=${requestId}] Dependency unavailable; answering 503: ${describeForOperator(exception)}`,
    );
    return unavailable;
  }

  private clientIsGone(response: Response): boolean {
    return response.headersSent || response.writableEnded || response.destroyed || response.socket?.destroyed === true;
  }

  private createEnvelope(
    exception: unknown,
    status: number,
    requestId: string,
    locale: RequestLocaleValue,
  ): ErrorEnvelope {
    if (!(exception instanceof HttpException)) {
      this.logUnexpected(exception, requestId);
      const fallback = fallbackErrorFor(HttpStatus.INTERNAL_SERVER_ERROR);
      return {
        success: false,
        error: {
          code: fallback.code,
          message: this.userMessages.error(fallback.code, locale) ?? fallback.message,
          requestId,
        },
      };
    }

    if (exception instanceof ZodSerializationException) {
      this.logUnexpected(exception, requestId);
    }

    const controlled = this.extractControlledError(exception, status);
    const useLocalized =
      locale === 'vi' ||
      this.userMessages.isDefaultErrorMessage(controlled.code, controlled.message, controlled.details);
    const declared = exception instanceof ApiException ? exception.localizedMessage?.[locale] : undefined;
    const localized =
      declared ?? (useLocalized ? this.userMessages.error(controlled.code, locale, controlled.details) : null);

    return {
      success: false,
      error: {
        code: controlled.code,
        message: localized ?? controlled.message,
        ...(controlled.details === undefined ? {} : { details: controlled.details }),
        requestId,
      },
    };
  }

  private extractControlledError(
    exception: HttpException,
    status: number,
  ): { code: string; message: string; details?: Readonly<Record<string, unknown>> } {
    const response = exception.getResponse();

    if (response && typeof response === 'object' && !Array.isArray(response)) {
      const candidate = response as Record<string, unknown>;
      if (
        typeof candidate.code === 'string' &&
        ERROR_CODE_PATTERN.test(candidate.code) &&
        typeof candidate.message === 'string'
      ) {
        const details = this.asDetails(candidate.details);
        return {
          code: candidate.code,
          message: candidate.message,
          ...(details === undefined ? {} : { details }),
        };
      }
    }

    return fallbackErrorFor(status);
  }

  private asDetails(value: unknown): Readonly<Record<string, unknown>> | undefined {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) return undefined;
    return value as Readonly<Record<string, unknown>>;
  }

  private logUnexpected(exception: unknown, requestId: string): void {
    const summary =
      exception instanceof Error ? `${exception.name}: ${exception.message}` : 'A non-Error value was thrown';
    const stack = exception instanceof Error ? exception.stack : undefined;
    this.logger.error(`[requestId=${requestId}] ${summary}`, stack);
  }
}
