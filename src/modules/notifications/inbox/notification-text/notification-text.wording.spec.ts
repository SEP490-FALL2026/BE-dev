import { CODE_LABELS, SHARED_LABELS } from './notification-labels.types';
import {
  nameLookupKey,
  NOTIFICATION_TEXTS,
  renderNotificationText,
  renderTemplate,
  templateBranches,
  templateSyntaxIssues,
  templateVariables,
} from './inbox-notification-text.policy';
import type { NotificationLocale, NotificationTexts, TextTemplate } from './notification-text.types';

/** F3: the wording of the English and Vietnamese sentences, read once the labels are in: no repeated word, no wrong article, no doubled full stop. */

const ctx = (locale: NotificationLocale, params: Record<string, unknown>) => ({
  params,
  locale,
  names: new Map<string, string>(),
  labelOf: () => undefined,
});

type Labels = Record<string, Record<string, Record<NotificationLocale, string>>>;
const sharedLabels = SHARED_LABELS as unknown as Labels;
const codeLabels = CODE_LABELS as unknown as Record<string, Labels>;

/** Every sentence with each `{key:enum}` replaced by each of its labels, so a label that reads badly in a sentence shows. */
function expanded(source: string, code: string, locale: NotificationLocale): string[] {
  const match = /\{([A-Za-z_]\w*):enum\}/.exec(source);
  if (!match) return [source];
  const values = { ...sharedLabels[match[1]], ...codeLabels[code]?.[match[1]] };
  const texts = Object.values(values).map((label) => label[locale]);
  return (texts.length > 0 ? texts : ['x']).flatMap((text) =>
    expanded(
      source.replace(match[0], () => text),
      code,
      locale,
    ),
  );
}

const BAD: readonly [string, RegExp][] = [
  ['a repeated word', /\b(\w+) \1\b/i],
  ['a before a vowel', /\ba (?=[aeiou])/i],
  ['a doubled full stop', /(?<!\.)\.\.(?!\.)/],
  ['a space before a comma', / ,/],
];

describe('notification sentences: wording', () => {
  it('has no repeated word, wrong article, doubled full stop or stray space in any sentence once the labels are in', () => {
    const problems: string[] = [];
    for (const [code, texts] of Object.entries(NOTIFICATION_TEXTS) as [string, NotificationTexts][]) {
      for (const locale of ['vi', 'en'] as const) {
        for (const part of ['title', 'message'] as const) {
          for (const branch of templateBranches(texts[locale][part])) {
            for (const sentence of expanded(branch, code, locale)) {
              // Only the English sentences have articles and a word that must not repeat (`\w` does not see Vietnamese letters).
              for (const [name, pattern] of BAD) {
                if (locale === 'vi' && (name === 'a before a vowel' || name === 'a repeated word')) continue;
                if (pattern.test(sentence.replace(/\{[^}]*\}/g, 'X')))
                  problems.push(`${code} ${locale}.${part} ${name}: ${sentence}`);
              }
            }
          }
        }
      }
    }
    expect(problems).toEqual([]);
  });

  it('prints the full stop of the sentence once when the text a person typed already ends with one', () => {
    const reason = renderTemplate('Reason: {reason}. Please resubmit.', ctx('en', { reason: 'Over the limit.' }));
    expect(reason).toBe('Reason: Over the limit. Please resubmit.');
    expect(renderTemplate('Lý do: {reason}.', ctx('vi', { reason: 'Quá hạn mức.' }))).toBe('Lý do: Quá hạn mức.');
    expect(renderTemplate('Lý do: {reason}.', ctx('vi', { reason: 'Quá hạn mức。' }))).toBe('Lý do: Quá hạn mức.');
    // An ellipsis the person typed stays an ellipsis, and a text without a full stop is left alone.
    expect(renderTemplate('Reason: {reason}.', ctx('en', { reason: 'Wait...' }))).toBe('Reason: Wait...');
    expect(renderTemplate('Reason: {reason}.', ctx('en', { reason: 'Too big' }))).toBe('Reason: Too big.');
    expect(renderTemplate('Reason: {reason}.', ctx('en', { reason: 'Too big.' }))).not.toContain('..');
  });

  it('keeps the helper honest: a template still lists its variables', () => {
    expect(templateVariables('A {reason}. B {x:enum}').map((v) => v.key)).toEqual(['reason', 'x']);
  });

  it('VD-N5: BUDGET_NEXT_YEAR_MISSING uses "ban hành"/"issued" and never "phê duyệt"/"approved" for both aggregated and legacy params', () => {
    const ccId = '00000000-0000-4000-8000-000000000001';
    const names = new Map([[nameLookupKey('COST_CENTER', ccId), 'CC Engineering']]);

    const viNew = renderNotificationText('BUDGET_NEXT_YEAR_MISSING', { year: 2027, costCenterCount: 2 }, 'vi', names);
    const enNew = renderNotificationText('BUDGET_NEXT_YEAR_MISSING', { year: 2027, costCenterCount: 2 }, 'en', names);
    expect(viNew.title).toBe('Ngân sách năm 2027 chưa được ban hành');
    expect(viNew.message).toContain('ban hành');
    expect(viNew.message).toContain('2 Cost Center');
    expect(viNew.message.toLowerCase()).not.toContain('phê duyệt');
    expect(viNew.title.toLowerCase()).not.toContain('phê duyệt');
    expect(enNew.title).toContain('issued');
    expect(enNew.message).toContain('issued');
    expect(enNew.message).toContain('2 Cost Center');
    expect(enNew.title.toLowerCase()).not.toContain('approved');
    expect(enNew.message.toLowerCase()).not.toContain('approved');

    const viLegacy = renderNotificationText(
      'BUDGET_NEXT_YEAR_MISSING',
      { year: 2027, costCenterId: ccId },
      'vi',
      names,
    );
    const enLegacy = renderNotificationText(
      'BUDGET_NEXT_YEAR_MISSING',
      { year: 2027, costCenterId: ccId },
      'en',
      names,
    );
    expect(viLegacy.message).toContain('CC Engineering');
    expect(viLegacy.message).toContain('ban hành');
    expect(viLegacy.message.toLowerCase()).not.toContain('phê duyệt');
    expect(enLegacy.message).toContain('CC Engineering');
    expect(enLegacy.message).toContain('issued');
    expect(enLegacy.message.toLowerCase()).not.toContain('approved');
  });

  it('renders BUDGET_NEXT_YEAR_MISSING for both new aggregated params and legacy costCenterId params', () => {
    const ccId = '00000000-0000-4000-8000-000000000001';
    const names = new Map([[nameLookupKey('COST_CENTER', ccId), 'CC Engineering']]);

    const viNew = renderNotificationText('BUDGET_NEXT_YEAR_MISSING', { year: 2027, costCenterCount: 3 }, 'vi', names);
    const enNew = renderNotificationText('BUDGET_NEXT_YEAR_MISSING', { year: 2027, costCenterCount: 3 }, 'en', names);
    expect(viNew.title).toContain('2027');
    expect(viNew.message).toContain('3');
    expect(viNew.message).not.toContain('không rõ tên');
    expect(enNew.title).toContain('2027');
    expect(enNew.message).toContain('3');
    expect(enNew.message).not.toContain('unnamed');

    const viLegacy = renderNotificationText(
      'BUDGET_NEXT_YEAR_MISSING',
      { year: 2027, costCenterId: ccId },
      'vi',
      names,
    );
    const enLegacy = renderNotificationText(
      'BUDGET_NEXT_YEAR_MISSING',
      { year: 2027, costCenterId: ccId },
      'en',
      names,
    );
    expect(viLegacy.message).toContain('CC Engineering');
    expect(enLegacy.message).toContain('CC Engineering');
  });

  it('renders a variant nested in a case, and the outer otherwise when the outer key is absent', () => {
    const nested: TextTemplate = {
      by: 'commitment',
      cases: {
        MONTHLY: {
          by: 'audience',
          cases: { SUPER_ADMIN: 'SA {a} {b}' },
          otherwise: 'IT {a}',
        },
      },
      otherwise: 'Legacy {c}',
    };

    expect(renderTemplate(nested, ctx('en', { commitment: 'MONTHLY', audience: 'SUPER_ADMIN', a: '1', b: '2' }))).toBe(
      'SA 1 2',
    );
    expect(renderTemplate(nested, ctx('en', { commitment: 'MONTHLY', audience: 'IT_ADMIN', a: '1' }))).toBe('IT 1');
    expect(renderTemplate(nested, ctx('en', { commitment: 'MONTHLY', a: '1' }))).toBe('IT 1');
    expect(renderTemplate(nested, ctx('en', { audience: 'SUPER_ADMIN', c: '3' }))).toBe('Legacy 3');
  });

  it('lists the variables of every leaf of a nested variant', () => {
    const nested: TextTemplate = {
      by: 'commitment',
      cases: {
        MONTHLY: {
          by: 'audience',
          cases: { SUPER_ADMIN: 'SA {a} {b}' },
          otherwise: 'IT {a}',
        },
      },
      otherwise: 'Legacy {c}',
    };

    expect(templateVariables(nested).map((v) => v.key)).toEqual(['a', 'b', 'a', 'c']);
  });

  it('refuses a variant nested deeper than one level', () => {
    const tooDeep: TextTemplate = {
      by: 'x',
      cases: {
        A: {
          by: 'y',
          cases: {
            B: {
              by: 'z',
              cases: { C: 'deep' },
              otherwise: 'd',
            },
          },
          otherwise: 'e',
        },
      },
      otherwise: 'f',
    };

    expect(templateSyntaxIssues(tooDeep).length).toBeGreaterThan(0);
    for (const texts of Object.values(NOTIFICATION_TEXTS) as NotificationTexts[]) {
      for (const locale of ['vi', 'en'] as const) {
        expect(templateSyntaxIssues(texts[locale].title)).toEqual([]);
        expect(templateSyntaxIssues(texts[locale].message)).toEqual([]);
      }
    }
  });
});
