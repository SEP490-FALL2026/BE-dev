import type { NestedArrayEntry, RegistryEvent } from './api-collection-registry';

const operations = ['requestTicketNeedDecide', 'requestTicketSpendDecide', 'spendBatchDecide'];
const bound = 'MAX_CROSS_CHECK_CANDIDATES';
const reason = 'LD-18 records the conflicting held plans. The cross-check accepts at most 499 similar plans.';

export const NESTED_ARRAYS_W8: readonly NestedArrayEntry[] = operations.map((operation) => ({
  key: `${operation}#results.mismatches.heldPlans`,
  classification: 'bounded',
  findings: [],
  owner: 'g5-request-submission-and-routing',
  businessMaximum: { maxItems: 499, source: `The cross-check and DTO enforce ${bound}.` },
  rationale: reason,
  removeWhen: 'Review if policy cross-check supports more candidates.',
}));

export const W8_REGISTRY_EVENTS: readonly RegistryEvent[] = NESTED_ARRAYS_W8.map(({ key }) => ({
  registry: 'nested',
  key,
  change: 'added',
  to: 'bounded',
  bound,
  finding: 'LD-18',
  item: 'g5-request-submission-and-routing',
  date: '2026-12-01',
  reason,
}));
