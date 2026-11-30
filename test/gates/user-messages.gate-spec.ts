import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { APP_ERROR_MESSAGES, APP_SUCCESS_MESSAGES, APP_USER_MESSAGES } from '../../src/app/messages/app-user-messages';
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
const INTERNAL_OR_RAW_VI = /\b(?:QĐ|FR|BR|INV)-|\b[A-Z]{2,}_[A-Z_]+\b/;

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
    if (entry.vi.trim() === entry.en.trim()) problems.push(`${label}: vi must differ from en`);
    if (INTERNAL_OR_RAW_VI.test(entry.vi)) {
      problems.push(`${label}: vi contains internal code or raw enum identifier`);
    }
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

  it('rejects a missing, empty, identical-to-en, or raw-code-containing vi translation and undeclared template placeholders (Ca F mutation check)', () => {
    const brokenErrors: Record<string, UserMessageEntry> = {
      ...APP_ERROR_MESSAGES,
      'ACCESS_REQUEST.NOT_FOUND': { vi: APP_ERROR_MESSAGES['ACCESS_REQUEST.NOT_FOUND'].vi, en: '   ' },
      'POLICY.NOT_FOUND': { vi: 'Thiếu {nonExistentField}', en: 'Missing.' },
      'POLICY.NOT_PUBLISHED': {
        vi: 'The policy has no published version.',
        en: 'The policy has no published version.',
      },
      'POLICY.NOT_IN_FORCE': { vi: 'Chính sách vi phạm QĐ-101 với OUT_OF_RANGE.', en: 'No version in force.' },
    };
    const brokenSuccesses: Record<string, UserMessageEntry> = { ...APP_SUCCESS_MESSAGES };
    delete brokenSuccesses['AUDIT.ACTIONS_LISTED'];

    const violations = findUserMessageViolations(brokenErrors, brokenSuccesses, exampleDetailKeys);
    expect(violations).toEqual(
      expect.arrayContaining([
        expect.stringContaining('ACCESS_REQUEST.NOT_FOUND: empty en translation'),
        expect.stringContaining('POLICY.NOT_FOUND (vi): {nonExistentField} missing from example.details'),
        expect.stringContaining('POLICY.NOT_PUBLISHED: vi must differ from en'),
        expect.stringContaining('POLICY.NOT_IN_FORCE: vi contains internal code or raw enum identifier'),
        expect.stringContaining('auditActionList success:AUDIT.ACTIONS_LISTED: missing translation entry'),
      ]),
    );
  });

  it('translates ASSESSMENT.REFERENCE_NOT_FOUND fields, PARAMETER.VALUE_INVALID problems, and refined Wave-6/common vi phrasings', () => {
    expect(APP_USER_MESSAGES.error('ASSESSMENT.REFERENCE_NOT_FOUND', 'vi', { field: 'vendorId' })).toBe(
      'Không tìm thấy nhà cung cấp được tham chiếu trong hồ sơ đánh giá.',
    );
    expect(APP_USER_MESSAGES.error('ASSESSMENT.REFERENCE_NOT_FOUND', 'en', { field: 'equivalentPlanId' })).toBe(
      'The referenced equivalent plan in the assessment does not exist.',
    );
    expect(
      APP_USER_MESSAGES.isDefaultErrorMessage(
        'ASSESSMENT.REFERENCE_NOT_FOUND',
        'The vendorId of the assessment does not exist.',
        { field: 'vendorId' },
      ),
    ).toBe(true);
    expect(APP_USER_MESSAGES.error('AUTHENTICATION_REQUIRED', 'vi')).toBe(
      'Phiên đăng nhập đã hết hạn hoặc không hợp lệ, vui lòng đăng nhập lại.',
    );
    expect(APP_USER_MESSAGES.error('INVALID_ACCESS_TOKEN', 'vi')).toBe(
      'Phiên đăng nhập đã hết hạn hoặc không hợp lệ, vui lòng đăng nhập lại.',
    );
    expect(APP_USER_MESSAGES.error('ACCESS_REQUEST.K1_ANNUAL_TERM_FIXED', 'vi')).toMatch(/gói cam kết năm/i);
    expect(APP_USER_MESSAGES.error('ACCESS_REQUEST.K1_ANNUAL_CONTRACT_TOO_SHORT', 'vi')).toMatch(/gói cam kết năm/i);
    expect(
      APP_USER_MESSAGES.error('PARAMETER.VALUE_INVALID', 'vi', {
        key: 'APPROVAL_SLA_WORKING_DAYS',
        problem: 'OUT_OF_RANGE',
      }),
    ).toBe('Giá trị tham số không hợp lệ: ngoài phạm vi cho phép.');
    expect(
      APP_USER_MESSAGES.isDefaultErrorMessage(
        'PARAMETER.VALUE_INVALID',
        'The value is not allowed for APPROVAL_SLA_WORKING_DAYS: OUT_OF_RANGE.',
        { key: 'APPROVAL_SLA_WORKING_DAYS', problem: 'OUT_OF_RANGE' },
      ),
    ).toBe(true);
    expect(APP_USER_MESSAGES.error('ACCESS_REQUEST.BENEFICIARY_NOT_LEFT', 'en')).toBe(
      'The request cannot be closed because its beneficiary has not left.',
    );
    expect(
      APP_USER_MESSAGES.isDefaultErrorMessage(
        'ACCESS_REQUEST.BENEFICIARY_NOT_LEFT',
        'The request cannot be closed because its beneficiary left: BENEFICIARY_NOT_LEFT.',
      ),
    ).toBe(true);
    expect(APP_USER_MESSAGES.error('PURCHASE_INVOICE.NOT_FOUND', 'en')).toBe('The purchase invoice was not found.');
    expect(
      APP_USER_MESSAGES.isDefaultErrorMessage(
        'PURCHASE_INVOICE.NOT_FOUND',
        'The purchase invoice was refused: NOT_FOUND.',
      ),
    ).toBe(true);
    expect(APP_USER_MESSAGES.error('SPEND.STEP_NOT_PENDING', 'en')).toBe('The spend step is not pending decision.');
    expect(
      APP_USER_MESSAGES.isDefaultErrorMessage(
        'SPEND.STEP_NOT_PENDING',
        'The spend step cannot be decided: STEP_NOT_PENDING.',
      ),
    ).toBe(true);
    for (const [code, entry] of Object.entries(APP_ERROR_MESSAGES)) {
      expect({ code, hasRawEnumInEn: INTERNAL_OR_RAW_VI.test(entry.en) }).toEqual({ code, hasRawEnumInEn: false });
    }
  });
});
