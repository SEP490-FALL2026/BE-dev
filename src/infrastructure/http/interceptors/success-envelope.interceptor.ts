import { CallHandler, ExecutionContext, Inject, Injectable, NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';
import { map, Observable } from 'rxjs';
import { RAW_RESPONSE_METADATA } from '../decorators/raw-response.decorator';
import {
  appendVaryHeader,
  localeFromAcceptLanguage,
  type RequestLocaleValue,
} from '../decorators/request-locale.decorator';
import {
  DEFAULT_SUCCESS_MESSAGE,
  SUCCESS_MESSAGE_OVERRIDE,
  SUCCESS_MESSAGE_METADATA,
} from '../decorators/api-success-response.decorator';
import { USER_MESSAGES, type UserMessages } from '../user-messages.port';

@Injectable()
export class SuccessEnvelopeInterceptor implements NestInterceptor {
  constructor(
    private readonly reflector: Reflector,
    @Inject(USER_MESSAGES) private readonly userMessages: UserMessages,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const isRawResponse = this.reflector.getAllAndOverride<boolean>(RAW_RESPONSE_METADATA, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isRawResponse) {
      return next.handle();
    }

    const message =
      this.reflector.getAllAndOverride<string>(SUCCESS_MESSAGE_METADATA, [context.getHandler(), context.getClass()]) ??
      DEFAULT_SUCCESS_MESSAGE;
    const locale = this.responseLocale(context);

    return next.handle().pipe(
      map((data: unknown) => {
        const key = this.chosenMessage(context) ?? message;
        return {
          success: true as const,
          message: key,
          messageText: this.userMessages.success(key, locale),
          data: data ?? null,
        };
      }),
    );
  }

  private responseLocale(context: ExecutionContext): RequestLocaleValue {
    const http = context.switchToHttp?.();
    const rawHeader = http?.getRequest?.<Request | undefined>()?.headers?.['accept-language'];
    const locale = localeFromAcceptLanguage(typeof rawHeader === 'string' ? rawHeader : undefined);
    const response = http?.getResponse?.<Response | undefined>();
    response?.setHeader?.('Content-Language', locale);
    appendVaryHeader(response, 'Accept-Language');
    return locale;
  }

  /** The message a handler put on the request for this call (`SUCCESS_MESSAGE_OVERRIDE`), read once the handler has answered. */
  private chosenMessage(context: ExecutionContext): string | null {
    const request = context.switchToHttp?.().getRequest<Record<string, unknown> | undefined>();
    const chosen = request?.[SUCCESS_MESSAGE_OVERRIDE];

    return typeof chosen === 'string' ? chosen : null;
  }
}
