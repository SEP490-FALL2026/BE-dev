import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { APP_ERROR_MESSAGES, APP_SUCCESS_MESSAGES } from '../../src/app/messages/app-user-messages';
import { extractMessageVariables } from '../../src/infrastructure/http/user-messages';
import type { UserMessageEntry } from '../../src/infrastructure/http/user-messages.port';
import { BODYLESS_RESPONSES, ROUTE_ERROR_CODES, SUCCESS_MESSAGES } from '../support/openapi-example-manifest';
import { COMMON_ERROR_CODES, USER_MESSAGE_SCOPE_OPERATIONS } from '../support/user-messages-scope';

interface OpenApiDoc {
  paths: Record<
    string,
    Record<
      string,
      {
        operationId?: string;
        responses?: Record<
          string,
          {
            content?: Record<
              string,
              {
                examples?: Record<
                  string,
                  { value?: { error?: { code?: string; details?: Readonly<Record<string, unknown>> } } }
                >;
              }
            >;
          }
        >;
      }
    >
  >;
}

const HTTP_METHODS = ['get', 'post', 'put', 'patch', 'delete'] as const;

function indexExampleDetailKeys(document: OpenApiDoc): Map<string, Set<string>> {
  const keysByOpCode = new Map<string, Set<string>>();
  for (const pathItem of Object.values(document.paths)) {
    for (const method of HTTP_METHODS) {
      const op = pathItem[method];
      if (!op?.operationId || !op.responses) continue;
      for (const response of Object.values(op.responses)) {
        const examples = response.content?.['application/json']?.examples;
        if (!examples) continue;
        for (const [code, example] of Object.entries(examples)) {
          const details = example.value?.error?.details;
          const keys = details && typeof details === 'object' ? Object.keys(details) : [];
          const mapKey = `${op.operationId}::${code}`;
          const set = keysByOpCode.get(mapKey) ?? new Set<string>();
          for (const key of keys) set.add(key);
          keysByOpCode.set(mapKey, set);
        }
      }
    }
  }
  return keysByOpCode;
}

export function findUserMessageViolations(
  errorCatalog: Readonly<Record<string, UserMessageEntry>>,
  successCatalog: Readonly<Record<string, UserMessageEntry>>,
  exampleDetailKeys: ReadonlyMap<string, ReadonlySet<string>>,
): string[] {
  const problems: string[] = [];
  const checkText = (label: string, entry: UserMessageEntry | undefined): UserMessageEntry | undefined => {
    if (!entry) {
      problems.push(`${label}: missing translation entry`);
      return undefined;
    }
    if (entry.vi.trim() === '') problems.push(`${label}: empty vi translation`);
    if (entry.en.trim() === '') problems.push(`${label}: empty en translation`);
    return entry;
  };

  for (const code of COMMON_ERROR_CODES) {
    const entry = checkText(`common:${code}`, errorCatalog[code]);
    if (!entry) continue;
    for (const locale of ['vi', 'en'] as const) {
      if (extractMessageVariables(entry[locale]).length > 0) {
        problems.push(`common:${code} (${locale}): variables not allowed in common error message`);
      }
    }
  }

  for (const operationId of USER_MESSAGE_SCOPE_OPERATIONS) {
    const byStatus = ROUTE_ERROR_CODES[operationId] ?? {};
    for (const [status, codes] of Object.entries(byStatus)) {
      for (const code of codes ?? []) {
        const entry = checkText(`${operationId} ${status} ${code}`, errorCatalog[code]);
        if (!entry) continue;
        const allowedKeys = exampleDetailKeys.get(`${operationId}::${code}`) ?? new Set<string>();
        for (const locale of ['vi', 'en'] as const) {
          for (const variable of extractMessageVariables(entry[locale])) {
            if (!allowedKeys.has(variable)) {
              problems.push(`${operationId} ${status} ${code} (${locale}): {${variable}} missing from example.details`);
            }
          }
        }
      }
    }

    if (Object.hasOwn(BODYLESS_RESPONSES, `${operationId} 200`)) continue;
    const successKey = SUCCESS_MESSAGES[operationId];
    if (!successKey) {
      problems.push(`${operationId}: missing SUCCESS_MESSAGES entry`);
      continue;
    }
    checkText(`${operationId} success:${successKey}`, successCatalog[successKey]);
  }

  return problems;
}

describe('user message catalog completeness gate (W6-16)', () => {
  const document = JSON.parse(readFileSync(join(process.cwd(), 'openapi.json'), 'utf8')) as OpenApiDoc;
  const exampleDetailKeys = indexExampleDetailKeys(document);

  it('covers all common error codes and every in-scope operation error code and success key with vi/en and valid placeholders', () => {
    expect(findUserMessageViolations(APP_ERROR_MESSAGES, APP_SUCCESS_MESSAGES, exampleDetailKeys)).toEqual([]);
  });

  it('rejects a missing or empty en translation and undeclared template placeholders (Ca F mutation check)', () => {
    const brokenErrors: Record<string, UserMessageEntry> = {
      ...APP_ERROR_MESSAGES,
      'ACCESS_REQUEST.NOT_FOUND': { vi: APP_ERROR_MESSAGES['ACCESS_REQUEST.NOT_FOUND'].vi, en: '   ' },
      'POLICY.NOT_FOUND': { vi: 'Thiếu {nonExistentField}', en: 'Missing.' },
    };
    const brokenSuccesses: Record<string, UserMessageEntry> = { ...APP_SUCCESS_MESSAGES };
    delete brokenSuccesses['AUDIT.ACTIONS_LISTED'];

    const violations = findUserMessageViolations(brokenErrors, brokenSuccesses, exampleDetailKeys);
    expect(violations).toEqual(
      expect.arrayContaining([
        expect.stringContaining('ACCESS_REQUEST.NOT_FOUND: empty en translation'),
        expect.stringContaining('POLICY.NOT_FOUND (vi): {nonExistentField} missing from example.details'),
        expect.stringContaining('auditActionList success:AUDIT.ACTIONS_LISTED: missing translation entry'),
      ]),
    );
  });
});
