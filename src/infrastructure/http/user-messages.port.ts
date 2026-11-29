import type { RequestLocaleValue } from './decorators/request-locale.decorator';

export const USER_MESSAGES = Symbol('USER_MESSAGES');

export interface UserMessageEntry {
  readonly vi: string;
  readonly en: string;
}

export interface UserMessages {
  error(code: string, locale: RequestLocaleValue, details?: Readonly<Record<string, unknown>>): string | null;
  success(key: string, locale: RequestLocaleValue): string | null;
}
