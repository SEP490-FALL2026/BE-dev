import type { AnalysisReadings } from '../decision-analysis.types';
import type { AnalysisLevel } from '../decision-analysis.types';
import type { AnalysisFacts } from '../analysis-facts.types';
import { findingsOf } from './analysis-findings.policy';
import { levelOf } from './analysis-level.policy';
import { questionOf, sentenceOf } from './analysis-sentences.policy';

export function ruleAnalysisOf(source: AnalysisFacts, readings: AnalysisReadings | null) {
  const findings = findingsOf(source, readings);
  return {
    level: levelOf(findings),
    questions: findings
      .filter((entry) => entry.level === 'ASK_MORE')
      .slice(0, 2)
      .map((entry) => ({ findingCode: entry.code, text: questionOf(entry) })),
    findings: findings.map((entry) => ({ ...entry, sentence: sentenceOf(entry, source) })),
  };
}

export function levelOfItems(items: readonly { level: AnalysisLevel }[]): AnalysisLevel {
  return levelOf(items);
}
