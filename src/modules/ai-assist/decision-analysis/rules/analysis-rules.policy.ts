import type { RequestLocaleValue } from '../../../../infrastructure/http/decorators/request-locale.decorator';
import type { AnalysisReadings } from '../decision-analysis.types';
import type { AnalysisLevel } from '../decision-analysis.types';
import type { AnalysisFact, AnalysisFacts } from '../analysis-facts.types';
import { withoutInstructions } from '../analysis-instruction.policy';
import { findingsOf } from './analysis-findings.policy';
import { levelOf } from './analysis-level.policy';
import { questionOf, sentenceOf } from './analysis-sentences.policy';

export function ruleAnalysisOf(
  source: AnalysisFacts,
  readings: AnalysisReadings | null,
  locale: RequestLocaleValue = 'vi',
) {
  const cleaned: AnalysisFacts = { ...source, businessReason: withoutInstructions(source.businessReason) };
  const findings = findingsOf(cleaned, readings);
  return {
    level: levelOf(findings),
    questions: findings
      .filter((entry) => entry.level === 'ASK_MORE')
      .slice(0, 2)
      .map((entry) => ({ findingCode: entry.code, text: questionOf(entry, locale) })),
    findings: findings.map((entry) => ({ ...entry, sentence: sentenceOf(entry, cleaned, locale) })),
  };
}

export function levelOfItems(items: readonly { level: AnalysisLevel }[]): AnalysisLevel {
  return levelOf(items);
}

const levelLabels: Record<RequestLocaleValue, Record<AnalysisLevel, string>> = {
  vi: { NO_ISSUE_FOUND: 'Chưa thấy vấn đề', CONSIDER: 'Cần cân nhắc', ASK_MORE: 'Cần hỏi thêm' },
  en: { NO_ISSUE_FOUND: 'No issue found', CONSIDER: 'Consider', ASK_MORE: 'Ask for more information' },
};

export const levelLabelOf = (level: AnalysisLevel, locale: RequestLocaleValue): string => levelLabels[locale][level];

export function factLabelOf(fact: AnalysisFact, locale: RequestLocaleValue): string {
  if (fact.code === 'DATA_MISSING' && fact.source === 'system') {
    return locale === 'en' ? fact.label : 'Mô hình chưa đọc dòng này trong yêu cầu nhóm.';
  }
  if (locale === 'vi') return fact.label;
  switch (fact.code) {
    case 'TERM':
      return fact.value === null ? 'Indefinite term' : `Requested term: ${fact.value} months`;
    case 'TERM_CROSS_YEAR':
      return 'The term extends into the next year.';
    case 'STOCK_FREE':
      return `${fact.value} available`;
    case 'DATA_MISSING':
      return fact.source === 'requests.policy-cross-check' ? 'The holding cross-check is missing data.' : fact.label;
    default:
      return fact.label;
  }
}
