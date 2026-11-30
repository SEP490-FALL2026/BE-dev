import type { RequestLocaleValue } from './decorators/request-locale.decorator';

export const USER_MESSAGES = Symbol('USER_MESSAGES');

export interface UserMessageEntry {
  readonly vi: string;
  readonly en: string;
  /** Additional raw English default templates or patterns emitted by shared domain throwers for the same code. */
  readonly rawEnDefaults?: readonly (string | RegExp)[];
  /** Optional per-detail-key value translations (`{ detailKey -> { rawValue -> { vi, en } } }`). */
  readonly detailTranslations?: Readonly<
    Record<string, Readonly<Record<string, Readonly<Record<RequestLocaleValue, string>>>>>
  >;
}

export interface UserMessages {
  error(code: string, locale: RequestLocaleValue, details?: Readonly<Record<string, unknown>>): string | null;
  isDefaultErrorMessage(code: string, rawMessage: string, details?: Readonly<Record<string, unknown>>): boolean;
  success(key: string, locale: RequestLocaleValue): string | null;
}
