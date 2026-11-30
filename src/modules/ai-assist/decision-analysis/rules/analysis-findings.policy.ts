import type { AnalysisFact, AnalysisFactCode, AnalysisFacts } from '../facts/analysis-facts.types';
import { ANALYSIS_LEVELS, FINDING_CODES, type AnalysisLevel, type FindingCode } from '../decision-analysis.types';

export const REASON_MIN_CHARS = 20;
type ReadingRelation = 'SILENT' | 'CONTRADICTS' | 'CONSISTENT';
interface FactReading {
  factCode: AnalysisFactCode;
  relation: ReadingRelation;
  quote?: string;
}
export interface AnalysisReadings {
  facts?: readonly FactReading[];
  duplicate?: 'SAME' | 'ONE_MISSING' | 'DISTINCT';
  reason?: 'NO_TASK' | 'STATES_TASK';
}

export interface AnalysisFinding {
  code: FindingCode;
  level: AnalysisLevel;
  confidence: 'HIGH' | 'MEDIUM' | 'INSUFFICIENT';
  factCode: AnalysisFactCode | null;
  aiReading: { relation: string; quote: string | null; quoteB: string | null } | null;
}

function finding(code: FindingCode, level: AnalysisLevel, factCode: AnalysisFactCode | null, reading?: FactReading) {
  const result: AnalysisFinding = {
    code,
    level,
    factCode,
    confidence: reading ? 'MEDIUM' : 'HIGH',
    aiReading: reading ? { relation: reading.relation, quote: reading.quote ?? null, quoteB: null } : null,
  };
  return result;
}

function heldFinding(facts: readonly AnalysisFact[], readings: AnalysisReadings | null): AnalysisFinding[] {
  const held = facts.find((entry) => entry.code === 'SAME_GROUP_HELD');
  if (!held) return [];
  const unused = held.planId && facts.some((entry) => entry.code === 'EXISTING_UNUSED' && entry.planId === held.planId);
  if (unused) return [finding('DUP_HELD_UNUSED', 'ASK_MORE', 'EXISTING_UNUSED')];

  const reading = readings?.facts?.find((entry) => entry.factCode === held.code && entry.relation !== 'CONSISTENT');
  return [finding('DUP_HELD', reading ? 'ASK_MORE' : 'CONSIDER', held.code, reading)];
}

function openFinding(facts: readonly AnalysisFact[], readings: AnalysisReadings | null): AnalysisFinding[] {
  if (!facts.some((entry) => entry.code === 'SAME_GROUP_OPEN')) return [];
  const duplicate = readings?.duplicate;
  const escalated = duplicate === 'SAME' || duplicate === 'ONE_MISSING';
  const result = finding('DUP_OPEN', escalated ? 'ASK_MORE' : 'CONSIDER', 'SAME_GROUP_OPEN');
  if (escalated) {
    result.confidence = 'MEDIUM';
    result.aiReading = { relation: duplicate, quote: null, quoteB: null };
  }
  return [result];
}

function equivalentOf(facts: readonly AnalysisFact[], readings: AnalysisReadings | null): AnalysisFinding[] {
  const source = facts.find((item) => item.code === 'DEPT_HAS_EQUIVALENT' || item.code === 'EQUIVALENT_ASSESSED');
  if (!source) return [];
  const reading = readings?.facts?.find((item) => item.factCode === source.code && item.relation === 'CONTRADICTS');
  return [finding('DEPT_HAS_EQUIVALENT', reading ? 'ASK_MORE' : 'CONSIDER', source.code, reading)];
}

function reasonFindings(source: AnalysisFacts, readings: AnalysisReadings | null, hasDuplicate: boolean) {
  const results: AnalysisFinding[] = [];
  const modelNoTask = readings?.reason === 'NO_TASK';
  const normalized = source.businessReason.normalize('NFKC').trim().replace(/\s+/gu, ' ');
  const short = [...normalized].length < REASON_MIN_CHARS;
  if (short || modelNoTask) {
    const result = finding('REASON_NO_TASK', hasDuplicate ? 'ASK_MORE' : 'CONSIDER', null);
    result.confidence = short ? 'INSUFFICIENT' : 'MEDIUM';
    if (!short && modelNoTask) {
      result.aiReading = { relation: 'NO_TASK', quote: null, quoteB: null };
    }
    results.push(result);
  }
  const contradiction = readings?.facts?.find((item) => item.factCode === 'TERM' && item.relation === 'CONTRADICTS');
  if (contradiction && source.facts.some((item) => item.code === 'TERM')) {
    results.push(finding('REASON_CONTRADICTS_DATA', 'ASK_MORE', 'TERM', contradiction));
  }
  return results;
}

export function findingsOf(source: AnalysisFacts, readings: AnalysisReadings | null): AnalysisFinding[] {
  const facts = source.facts;
  const duplicatesFound = [...heldFinding(facts, readings), ...openFinding(facts, readings)];
  const results = [
    ...duplicatesFound,
    ...equivalentOf(facts, readings),
    ...reasonFindings(source, readings, duplicatesFound.length > 0),
  ];
  const budget = facts.find(
    (item) => item.code === 'RESERVE_USED' || (item.code === 'BUDGET_AFTER' && item.value === 'USES_RESERVE'),
  );
  if (budget) results.push(finding('BUDGET_WATCH', 'CONSIDER', budget.code));
  if (
    facts.some((item) => item.code === 'STOCK_FREE' && typeof item.value === 'number' && item.value >= source.quantity)
  ) {
    results.push(finding('STOCK_AVAILABLE', 'NO_ISSUE_FOUND', 'STOCK_FREE'));
  }
  return results
    .sort(
      (a, b) =>
        ANALYSIS_LEVELS.indexOf(b.level) - ANALYSIS_LEVELS.indexOf(a.level) ||
        FINDING_CODES.indexOf(a.code) - FINDING_CODES.indexOf(b.code),
    )
    .slice(0, 5);
}
