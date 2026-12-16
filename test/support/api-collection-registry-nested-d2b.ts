import type { NestedArrayEntry, RegistryEvent } from './api-collection-registry';

const KEY = 'departmentSuccessorCandidatesList#candidates';
const OWNER = 'api-list-detail-contract-remediation';
const FINDING = 'LD-81';

export const NESTED_ARRAYS_D2B: readonly NestedArrayEntry[] = [
  {
    key: KEY,
    classification: 'unbounded',
    findings: [FINDING],
    owner: OWNER,
    rationale: 'The Super Admin receives every eligible successor of the named department for the requested date.',
    removeWhen: 'Review when the successor selection contract gets a maximum or pagination.',
  },
];

export const D2B_REGISTRY_EVENTS: readonly RegistryEvent[] = [
  {
    registry: 'nested',
    key: KEY,
    change: 'added',
    to: 'unbounded',
    finding: FINDING,
    item: OWNER,
    date: '2026-12-15',
    reason: 'The successor selection route returns the full list for the department and date.',
    ownerDecision: 'D2 branch B approval on 15/12/2026 to keep the full list and register LD-81.',
  },
];
