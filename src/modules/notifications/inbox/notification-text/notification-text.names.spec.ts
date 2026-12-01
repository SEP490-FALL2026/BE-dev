import { IN_APP_NOTIFICATION_CODES } from '../../public/notifications.types';
import {
  NOTIFICATION_TEXTS,
  nameLookupKey,
  nameRefsOfTemplate,
  renderTemplate,
} from './inbox-notification-text.policy';
import { NAME_FALLBACK, NAME_KIND_BY_KEY, type NotificationLocale, type TextTemplate } from './notification-text.types';

/**
 * What a sentence says when the name of an id is unknown (FIX-O1): the phrase must not repeat the noun the sentence puts in front of
 * it. "Yêu cầu {requestId:name} đã được gửi" with the phrase "một yêu cầu" read "Yêu cầu một yêu cầu đã được gửi".
 */

const LOCALES: readonly NotificationLocale[] = ['vi', 'en'];
const BEFORE_NAME = /(\p{L}+) \{(\w+):name\}/gu;

const branchesOf = (template: TextTemplate): string[] =>
  typeof template === 'string' ? [template] : [...Object.values(template.cases), template.otherwise];

/** Every `{word} {key:name}` pair of the table, by locale: the word the sentence puts before a name, and the key it names. */
const nounsBeforeNames = (locale: NotificationLocale): { code: string; word: string; key: string }[] =>
  IN_APP_NOTIFICATION_CODES.flatMap((code) =>
    (['title', 'message'] as const)
      .flatMap((part) => branchesOf(NOTIFICATION_TEXTS[code][locale][part]))
      .flatMap((branch) => [...branch.matchAll(BEFORE_NAME)].map((m) => ({ code, word: m[1], key: m[2] }))),
  );

describe('NAME_FALLBACK: the phrase for an unknown name (FIX-O1)', () => {
  it.each(LOCALES)('is not the noun the sentence puts before it (%s)', (locale) => {
    const repeated = nounsBeforeNames(locale).filter(({ word, key }) => {
      const kind = NAME_KIND_BY_KEY[key];
      const phrase = kind ? NAME_FALLBACK[kind][locale] : '';
      return phrase.toLowerCase().split(/\s+/).includes(word.toLowerCase());
    });
    expect(repeated).toEqual([]);
  });

  it.each(LOCALES)('is a neutral phrase for a request, whatever precedes it (%s)', (locale) => {
    expect(NAME_FALLBACK.REQUEST[locale]).toBe(locale === 'vi' ? '(không rõ tên)' : '(unnamed)');
  });
});

describe(':person formatter and EMPLOYEE_DETAIL name kind', () => {
  const EMP = '00000000-0000-0000-0000-000000000001';
  const PLAN = '00000000-0000-0000-0000-000000000002';

  it('prints the EMPLOYEE_DETAIL name when present and falls back by locale when absent', () => {
    const names = new Map([[nameLookupKey('EMPLOYEE_DETAIL', EMP), 'Nguyễn Văn An (NV0001)']]);
    expect(
      renderTemplate('Của {employeeId:person}.', {
        params: { employeeId: EMP },
        locale: 'vi',
        names,
        labelOf: () => undefined,
      }),
    ).toBe('Của Nguyễn Văn An (NV0001).');
    expect(
      renderTemplate('Của {employeeId:person}.', {
        params: { employeeId: EMP },
        locale: 'vi',
        names: new Map(),
        labelOf: () => undefined,
      }),
    ).toBe('Của một nhân viên.');
    expect(
      renderTemplate('For {employeeId:person}.', {
        params: { employeeId: EMP },
        locale: 'en',
        names: new Map(),
        labelOf: () => undefined,
      }),
    ).toBe('For an employee.');
  });

  it('prints nothing when :person is used on a key whose kind is not EMPLOYEE', () => {
    expect(
      renderTemplate('Plan {planId:person}!', {
        params: { planId: PLAN },
        locale: 'en',
        names: new Map(),
        labelOf: () => undefined,
      }),
    ).toBe('Plan !');
  });

  it('collects EMPLOYEE_DETAIL for :person and EMPLOYEE for :name in nameRefsOfTemplate', () => {
    expect(
      nameRefsOfTemplate('{employeeId:person} / {holderEmployeeId:name} / {planId:person}', {
        employeeId: EMP,
        holderEmployeeId: EMP,
        planId: PLAN,
      }),
    ).toEqual([
      { kind: 'EMPLOYEE_DETAIL', id: EMP },
      { kind: 'EMPLOYEE', id: EMP },
    ]);
  });
});
