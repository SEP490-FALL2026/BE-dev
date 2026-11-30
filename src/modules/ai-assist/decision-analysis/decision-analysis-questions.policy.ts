import type { AnalysisFacts } from './analysis-facts.types';
import { ruleAnalysisOf } from './rules/analysis-rules.policy';

export function questionCandidatesOf(source: AnalysisFacts) {
  return ruleAnalysisOf(source, null).findings.map((finding) => finding.code);
}
