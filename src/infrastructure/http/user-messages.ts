import type { RequestLocaleValue } from './decorators/request-locale.decorator';
import type { UserMessageEntry, UserMessages } from './user-messages.port';

const PLACEHOLDER_PATTERN = /\{([a-zA-Z0-9_]+)\}/g;

/** Lists all `{name}` placeholder names occurring in a message template. */
export function extractMessageVariables(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(PLACEHOLDER_PATTERN)) {
    names.push(match[1]);
  }
  return names;
}

/** Replaces `{name}` placeholders using `details`; missing or non-primitive fields keep their placeholder intact. */
export function interpolateMessage(template: string, details?: Readonly<Record<string, unknown>>): string {
  if (!details) return template;

  return template.replace(PLACEHOLDER_PATTERN, (placeholder, key: string) => {
    if (!Object.hasOwn(details, key)) return placeholder;
    const value = details[key];
    if (value === undefined || value === null) return placeholder;
    if (Array.isArray(value)) return value.join(', ');
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      return String(value);
    }
    return placeholder;
  });
}

/** Merges modular message catalog parts while refusing duplicate keys. */
export function mergeMessageCatalog(
  parts: readonly Readonly<Record<string, UserMessageEntry>>[],
): Readonly<Record<string, UserMessageEntry>> {
  const combined: Record<string, UserMessageEntry> = {};
  for (const part of parts) {
    for (const [key, entry] of Object.entries(part)) {
      if (Object.hasOwn(combined, key)) {
        throw new Error(`Duplicate message catalog key: ${key}`);
      }
      combined[key] = entry;
    }
  }
  return combined;
}

function localizeDetails(
  entry: UserMessageEntry,
  locale: RequestLocaleValue,
  details?: Readonly<Record<string, unknown>>,
): Readonly<Record<string, unknown>> | undefined {
  if (!details || !entry.detailTranslations) return details;
  const translated: Record<string, unknown> = { ...details };
  for (const [key, valueMap] of Object.entries(entry.detailTranslations)) {
    const raw = details[key];
    if (typeof raw === 'string' && Object.hasOwn(valueMap, raw)) {
      translated[key] = valueMap[raw][locale];
    }
  }
  return translated;
}

function matchesRawDefault(
  entry: UserMessageEntry,
  rawMessage: string,
  details?: Readonly<Record<string, unknown>>,
): boolean {
  if (interpolateMessage(entry.en, details) === rawMessage) return true;
  if (!entry.rawEnDefaults) return false;
  return entry.rawEnDefaults.some((pattern) =>
    typeof pattern === 'string' ? interpolateMessage(pattern, details) === rawMessage : pattern.test(rawMessage),
  );
}

/** Builds a runtime `UserMessages` adapter backed by static Vietnamese/English error and success dictionaries. */
export function createUserMessages(
  errors: Readonly<Record<string, UserMessageEntry>>,
  successes: Readonly<Record<string, UserMessageEntry>>,
): UserMessages {
  return {
    error(code: string, locale: RequestLocaleValue, details?: Readonly<Record<string, unknown>>): string | null {
      if (!Object.hasOwn(errors, code)) return null;
      const entry = errors[code];
      return interpolateMessage(entry[locale], localizeDetails(entry, locale, details));
    },
    isDefaultErrorMessage(code: string, rawMessage: string, details?: Readonly<Record<string, unknown>>): boolean {
      if (!Object.hasOwn(errors, code)) return false;
      return matchesRawDefault(errors[code], rawMessage, details);
    },
    success(key: string, locale: RequestLocaleValue): string | null {
      return Object.hasOwn(successes, key) ? successes[key][locale] : null;
    },
  };
}
