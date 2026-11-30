import { createHash } from 'node:crypto';
import type { AnalysisContextV2 } from '../ai-service/ai-contract-v2.types';
import type { AiProviderMode } from '../ai-service/ai-service.types';
import type { AnalysisFacts } from '../decision-analysis/analysis-facts.types';
import { questionCandidatesOf } from '../decision-analysis/decision-analysis-questions.policy';

export const ANALYSIS_CONTEXT_VERSION = 'analysis-context-v1';
const quoteableFacts = ['SAME_GROUP_HELD', 'DEPT_HAS_EQUIVALENT', 'EQUIVALENT_ASSESSED', 'TERM'] as const;
const questionCodes = [
  'DUP_HELD',
  'DUP_HELD_UNUSED',
  'DUP_OPEN',
  'DEPT_HAS_EQUIVALENT',
  'REASON_NO_TASK',
  'REASON_CONTRADICTS_DATA',
] as const;

type FactCode = (typeof quoteableFacts)[number];
type QuestionCode = (typeof questionCodes)[number];

export interface ComposedAnalysisContext {
  wire: AnalysisContextV2;
  sources: AnalysisFacts[];
  stepKinds: ('NEED' | 'SPEND')[];
}

const truncate = (text: string, limit: number): string => [...text].slice(0, limit).join('');
const truncateTerm = (row: AnalysisFacts): string | null => {
  const term = row.facts.find((fact) => fact.code === 'TERM');
  return term ? truncate(term.label, 60) : null;
};
const requestRef = (index: number): string => `R${String(index + 1).padStart(3, '0')}`;
const ref = (prefix: string, index: number): string => `${prefix}${String(index + 1).padStart(2, '0')}`;

function pairsOf(sources: readonly AnalysisFacts[]): AnalysisContextV2['pairTasks'] {
  const pairs: AnalysisContextV2['pairTasks'] = [];
  for (const [left, source] of sources.entries()) {
    for (const [right, peer] of sources.entries()) {
      if (right <= left) continue;
      const sameGroup =
        source.facts.some((fact) => fact.code === 'SAME_GROUP_OPEN' && fact.requestId === peer.requestId) ||
        peer.facts.some((fact) => fact.code === 'SAME_GROUP_OPEN' && fact.requestId === source.requestId);
      if (sameGroup) pairs.push({ ref: ref('P', pairs.length), a: requestRef(left), b: requestRef(right) });
    }
  }
  return pairs.slice(0, 6);
}

export function composeAnalysisContext(rows: readonly AnalysisFacts[]): ComposedAnalysisContext {
  const sources = rows.slice(0, 6);
  const requests = sources.map((row, index) => ({
    ref: requestRef(index),
    softwareName: truncate(row.softwareName ?? '', 200),
    planName: truncate(row.planName ?? '', 200),
    termLabel: truncateTerm(row),
    reason: truncate(row.businessReason, 1000),
    replyNote: row.replyNote === null ? null : truncate(row.replyNote, 1000),
  }));
  const facts = sources
    .flatMap((row, at) =>
      row.facts.flatMap((entry) =>
        quoteableFacts.includes(entry.code as FactCode)
          ? [{ code: entry.code as FactCode, requestRef: requestRef(at), label: truncate(entry.label, 500) }]
          : [],
      ),
    )
    .slice(0, 24)
    .map((entry, at) => ({ ...entry, id: ref('F', at) }));
  const relationTasks = facts
    .slice(0, 12)
    .map(({ id, requestRef }) => ({ key: `${requestRef}_${id}`, requestRef, factId: id }));
  const questionSlots = sources
    .flatMap((row, at) =>
      questionCandidatesOf(row).flatMap((code) =>
        questionCodes.includes(code as QuestionCode)
          ? [{ findingCode: code as QuestionCode, requestRef: requestRef(at) }]
          : [],
      ),
    )
    .slice(0, 8)
    .map((entry, at) => ({ ...entry, slot: ref('Q', at) }));
  return {
    sources,
    stepKinds: sources.map((source) => (source.role === 'NEED' ? 'NEED' : 'SPEND')),
    wire: { requests, facts, relationTasks, pairTasks: pairsOf(sources), questionSlots },
  };
}

export function fingerprintOf(
  context: ComposedAnalysisContext,
  contextVersion: string,
  providerMode: AiProviderMode,
): string {
  const input = { contextVersion, providerMode, stepKinds: context.stepKinds, context: context.wire };
  const json = JSON.stringify(input, (_, value: unknown) => {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return value;
    return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)));
  });
  return createHash('sha256').update(json).digest('hex');
}
