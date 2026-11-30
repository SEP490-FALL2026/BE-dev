import { CallHandler, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { firstValueFrom, of } from 'rxjs';
import {
  DEFAULT_SUCCESS_MESSAGE,
  SUCCESS_MESSAGE_OVERRIDE,
  SUCCESS_MESSAGE_METADATA,
} from '../decorators/api-success-response.decorator';
import { RAW_RESPONSE_METADATA } from '../decorators/raw-response.decorator';
import { createUserMessages } from '../user-messages';
import { SuccessEnvelopeInterceptor } from './success-envelope.interceptor';

const userMessages = createUserMessages(
  {},
  {
    'ACCESS_REQUEST.SUBMITTED': { vi: 'Đã gửi yêu cầu cấp quyền.', en: 'Access request submitted.' },
    'GROUP_REQUEST.SUBMITTED': { vi: 'Đã gửi yêu cầu nhóm.', en: 'Group access request submitted.' },
  },
);

/**
 * Uses a real Reflector over real metadata rather than a stubbed one. A stub would pass
 * even if the interceptor read the wrong key, which is the whole thing worth pinning here.
 */
function contextFor(
  metadata: Record<symbol, unknown> = {},
  acceptLanguage?: string,
  headersWritten: Record<string, string> = {},
): ExecutionContext {
  const handler = (): void => undefined;
  class ProbeController {}

  for (const key of Object.getOwnPropertySymbols(metadata)) {
    Reflect.defineMetadata(key, metadata[key], handler);
  }

  return {
    getHandler: () => handler,
    getClass: () => ProbeController,
    switchToHttp: () => ({
      getRequest: () => ({ headers: acceptLanguage === undefined ? {} : { 'accept-language': acceptLanguage } }),
      getResponse: () => ({
        getHeader: (name: string) => headersWritten[name],
        setHeader: (name: string, value: string) => {
          headersWritten[name] = value;
        },
      }),
    }),
  } as unknown as ExecutionContext;
}

function handlerReturning(value: unknown): CallHandler {
  return { handle: () => of(value) };
}

describe('SuccessEnvelopeInterceptor', () => {
  const interceptor = new SuccessEnvelopeInterceptor(new Reflector(), userMessages);

  it('wraps an ordinary payload with the default message and messageText null when untranslated', async () => {
    const headers: Record<string, string> = {};
    const result = await firstValueFrom(
      interceptor.intercept(contextFor({}, undefined, headers), handlerReturning({ id: 1 })),
    );

    expect(result).toEqual({ success: true, message: DEFAULT_SUCCESS_MESSAGE, messageText: null, data: { id: 1 } });
    expect(headers['Content-Language']).toBe('vi');
    expect(headers['Vary']).toBe('Accept-Language');
  });

  it('uses the message a handler declares and renders messageText in vi by default and en when requested', async () => {
    const contextVi = contextFor({ [SUCCESS_MESSAGE_METADATA]: 'ACCESS_REQUEST.SUBMITTED' });
    const headersEn: Record<string, string> = {};
    const contextEn = contextFor(
      { [SUCCESS_MESSAGE_METADATA]: 'ACCESS_REQUEST.SUBMITTED' },
      'en-US,en;q=0.9',
      headersEn,
    );

    await expect(firstValueFrom(interceptor.intercept(contextVi, handlerReturning({ id: 1 })))).resolves.toEqual({
      success: true,
      message: 'ACCESS_REQUEST.SUBMITTED',
      messageText: 'Đã gửi yêu cầu cấp quyền.',
      data: { id: 1 },
    });
    await expect(firstValueFrom(interceptor.intercept(contextEn, handlerReturning({ id: 1 })))).resolves.toEqual({
      success: true,
      message: 'ACCESS_REQUEST.SUBMITTED',
      messageText: 'Access request submitted.',
      data: { id: 1 },
    });
    expect(headersEn['Content-Language']).toBe('en');
    expect(headersEn['Vary']).toBe('Accept-Language');
  });

  it('answers with the message a handler put on the request for this call, over the one it declares', async () => {
    const handler = (): void => undefined;
    class ProbeController {}
    Reflect.defineMetadata(SUCCESS_MESSAGE_METADATA, 'ACCESS_REQUEST.SUBMITTED', handler);
    const context = {
      getHandler: () => handler,
      getClass: () => ProbeController,
      switchToHttp: () => ({
        getRequest: () => ({ headers: {}, [SUCCESS_MESSAGE_OVERRIDE]: 'GROUP_REQUEST.SUBMITTED' }),
        getResponse: () => ({ setHeader: () => undefined }),
      }),
    } as unknown as ExecutionContext;

    const result = await firstValueFrom(interceptor.intercept(context, handlerReturning({ id: 1 })));

    expect(result).toMatchObject({ message: 'GROUP_REQUEST.SUBMITTED', messageText: 'Đã gửi yêu cầu nhóm.' });
  });

  it('represents an empty body as null rather than dropping the envelope', async () => {
    const result = await firstValueFrom(interceptor.intercept(contextFor(), handlerReturning(undefined)));

    expect(result).toEqual({ success: true, message: DEFAULT_SUCCESS_MESSAGE, messageText: null, data: null });
  });

  it('passes a raw response through untouched and sets no Content-Language envelope header', async () => {
    const headers: Record<string, string> = {};
    const context = contextFor({ [RAW_RESPONSE_METADATA]: true }, 'en', headers);

    await expect(firstValueFrom(interceptor.intercept(context, handlerReturning('id,name\n1,figma')))).resolves.toBe(
      'id,name\n1,figma',
    );
    expect(headers['Content-Language']).toBeUndefined();
    expect(headers['Vary']).toBeUndefined();
  });

  it('does not turn a raw null into an envelope', async () => {
    const context = contextFor({ [RAW_RESPONSE_METADATA]: true });

    await expect(firstValueFrom(interceptor.intercept(context, handlerReturning(null)))).resolves.toBeNull();
  });
});
