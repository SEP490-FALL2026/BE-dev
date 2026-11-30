import type { AnalysisLevel } from '../decision-analysis.types';
import type { AnalysisFacts } from '../facts/analysis-facts.types';
import { findingsOf, type AnalysisReadings } from './analysis-findings.policy';
import { levelOf } from './analysis-level.policy';
import { sentenceOf } from './analysis-sentences.policy';

export function ruleAnalysisOf(source: AnalysisFacts, readings: AnalysisReadings | null) {
  const findings = findingsOf(source, readings);
  return {
    level: levelOf(findings),
    findings: findings.map((entry) => ({ ...entry, sentence: sentenceOf(entry, source) })),
  };
}

export function levelOfItems(items: readonly { level: AnalysisLevel }[]): AnalysisLevel {
  return levelOf(items);
}
