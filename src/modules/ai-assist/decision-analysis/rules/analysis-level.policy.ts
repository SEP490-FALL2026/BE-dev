import { ANALYSIS_LEVELS, type AnalysisLevel } from '../decision-analysis.types';

export function levelOf(findings: readonly { level: AnalysisLevel }[]): AnalysisLevel {
  return ANALYSIS_LEVELS[Math.max(0, ...findings.map((finding) => ANALYSIS_LEVELS.indexOf(finding.level)))];
}
