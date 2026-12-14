import type { RegistryEvent } from './api-collection-registry';

export const D1B_REGISTRY_EVENTS: readonly RegistryEvent[] = [
  {
    registry: 'nested',
    key: 'budgetProposalGet#proposal.formLines.lines',
    change: 'added',
    to: 'bounded',
    bound: 'PROPOSAL_FORM_LINES_MAX',
    finding: 'LD-80',
    item: 'openapi-response-examples',
    date: '2026-12-14',
    reason: 'A proposal detail includes the stored BM-10 rows, bounded at 200 by schema and reader.',
  },
];
