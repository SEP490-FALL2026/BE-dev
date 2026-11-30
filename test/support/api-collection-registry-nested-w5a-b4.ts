import type { NestedArrayEntry, RegistryEvent } from './api-collection-registry';

export const NESTED_ARRAYS_W5A_B4: readonly NestedArrayEntry[] = [
  {
    key: 'requestTicketSpendDecide#results.mismatches',
    classification: 'bounded',
    findings: [],
    owner: 'b03-my-requests',
    businessMaximum: {
      maxItems: 1,
      source: 'ticketSpendResultSchema enforces one cross-check question at step 1.7 with maxItems 1.',
    },
    rationale:
      'Evidence is shown only for an eligible item whose conflicting holdings are unconfirmed (SPEC 6.2.1(8)).',
    removeWhen: 'Review when step 1.7 gains another cross-check question; Owner approved T21 in D-23 on 30/11/2026.',
  },
  {
    key: 'spendBatchDecide#results.mismatches',
    classification: 'bounded',
    findings: [],
    owner: 'b03-my-requests',
    businessMaximum: {
      maxItems: 1,
      source: 'resultSchema in spend-approval.dto.ts enforces one cross-check question at step 1.7 with maxItems 1.',
    },
    rationale: 'Evidence is shown only for an eligible batch member with an unconfirmed conflict (SPEC 6.2.1(8)).',
    removeWhen: 'Review when step 1.7 gains another cross-check question; Owner approved T21 in D-23 on 30/11/2026.',
  },
];

export const W5A_B4_REGISTRY_EVENTS: readonly RegistryEvent[] = [
  {
    registry: 'nested',
    key: 'requestTicketSpendDecide#results.mismatches',
    change: 'added',
    to: 'bounded',
    bound: 'ticketSpendResultSchema',
    finding: 'LD-14',
    item: 'b03-my-requests',
    date: '2026-11-30',
    reason:
      'W5a SPEC 6.2.1(8), T21 approved in D-23: one bounded cross-check question per eligible ticket spend result.',
  },
  {
    registry: 'nested',
    key: 'spendBatchDecide#results.mismatches',
    change: 'added',
    to: 'bounded',
    bound: 'resultSchema',
    finding: 'LD-14',
    item: 'b03-my-requests',
    date: '2026-11-30',
    reason:
      'W5a SPEC 6.2.1(8), T21 approved in D-23: one bounded cross-check question per eligible batch spend result.',
  },
];
