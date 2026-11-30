import type { NestedArrayEntry, RegistryEvent } from './api-collection-registry';

const owner = 'api-list-detail-contract-remediation';
const bounds = [
  ['accessRequestDecisionAnalysisGet#analysis.policyChecks', 4],
  ['accessRequestDecisionAnalysisGet#analysis.findings', 5],
  ['accessRequestDecisionAnalysisGet#analysis.facts', 24],
  ['accessRequestDecisionAnalysisGet#analysis.questions', 2],
  ['requestTicketDecisionAnalysisGet#analysis.policyChecks', 24],
  ['requestTicketDecisionAnalysisGet#analysis.findings', 5],
  ['requestTicketDecisionAnalysisGet#analysis.facts', 24],
  ['requestTicketDecisionAnalysisGet#analysis.questions', 2],
  ['requestTicketDecisionAnalysisGet#analysis.pairs', 6],
] as const;

export const NESTED_ARRAYS_W5A_B7: readonly NestedArrayEntry[] = bounds.map(([key, maxItems]) => ({
  key,
  owner,
  classification: 'bounded',
  findings: [],
  businessMaximum: { maxItems, source: `decision-analysis.dto.ts max(${maxItems})` },
  rationale: 'The decision analysis is bounded by the number of items or the display limit in SPEC §6.5.',
  removeWhen: 'Review when the decision analysis DTO bound changes.',
}));

export const W5A_B7_REGISTRY_EVENTS: readonly RegistryEvent[] = bounds.map(([key, maxItems]) => ({
  registry: 'nested',
  key,
  change: 'added',
  to: 'bounded',
  finding: 'LD-14',
  item: owner,
  date: '2026-11-30',
  bound: `max(${maxItems})`,
  reason: 'W5a B7 records the bounded findings, facts and policy checks of the decision analysis.',
}));
