import type { NestedArrayEntry, RegistryEvent } from './api-collection-registry';

export const NESTED_ARRAYS_W5A_B3: readonly NestedArrayEntry[] = [
  {
    key: 'requestTicketNeedDecide#results.mismatches',
    classification: 'bounded',
    findings: [],
    owner: 'b03-my-requests',
    businessMaximum: {
      maxItems: 1,
      source: 'One cross-check question at step 1.2; ticketNeedResultSchema bounds mismatches to one.',
    },
    rationale: 'Evidence for an unconfirmed mismatch of an item whose caller passed its guards (SPEC 6.2.1, T21).',
    removeWhen: 'Review when step 1.2 gains another cross-check question; Owner approved T21 in D-23 on 30/11/2026.',
  },
];

export const W5A_B3_REGISTRY_EVENTS: readonly RegistryEvent[] = [
  {
    registry: 'nested',
    key: 'requestTicketNeedDecide#results.mismatches',
    change: 'added',
    to: 'bounded',
    bound: 'ticketNeedResultSchema',
    finding: 'LD-14',
    item: 'b03-my-requests',
    date: '2026-11-30',
    reason:
      'W5a SPEC 6.2.1(8), T21: one cross-check question per eligible need-decision result; maxItems 1 is enforced by ticketNeedResultSchema.',
  },
];
